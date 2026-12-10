#!/usr/bin/env python3
"""Yalnız Ahmet'in fork'unda: .ipa'yı App Store Connect'e Apple'ın resmi Build Uploads API'si
ile yükler (Linux'ta çalışır; Transporter, altool, Mac gerekmez).

Kullanım: asc-upload.py <ipa> <app_id> <version> <build_number>
Ortam: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (key içeriği)
Akış: POST /v1/buildUploads -> POST /v1/buildUploadFiles -> parçaları PUT ->
      PATCH uploaded=true -> GET /v1/buildUploads/{id} durumu COMPLETE/FAILED olana kadar ->
      build VALID olunca uygulamanın tüm internal TestFlight gruplarına eklenir.
"""
import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request

import jwt  # PyJWT[crypto]

API = "https://api.appstoreconnect.apple.com"


def token():
    now = int(time.time())
    return jwt.encode(
        {"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
        os.environ["ASC_KEY_P8"],
        algorithm="ES256",
        headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"},
    )


def api(method, path, body=None, soft=False):
    data = json.dumps(body).encode() if body is not None else None
    for attempt in range(1, 4):
        req = urllib.request.Request(API + path, data=data, method=method, headers={
            "Authorization": f"Bearer {token()}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        })
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")[:500]
            # Yeni key'lerde ara sıra geçici 401 görülüyor; 5xx de tekrar denenir.
            if attempt < 3 and (e.code == 401 or e.code >= 500):
                time.sleep(5)
                continue
            if soft:
                print(f"::warning::{method} {path} -> HTTP {e.code}: {msg}")
                return None
            sys.exit(f"{method} {path} -> HTTP {e.code}: {msg}")


def main():
    ipa, app_id, version, build = sys.argv[1:5]
    size = os.path.getsize(ipa)
    print(f"{ipa}: {size} bayt, sürüm {version} ({build})")

    bu = api("POST", "/v1/buildUploads", {"data": {
        "type": "buildUploads",
        "attributes": {"cfBundleShortVersionString": version, "cfBundleVersion": build, "platform": "IOS"},
        "relationships": {"app": {"data": {"type": "apps", "id": str(app_id)}}},
    }})["data"]["id"]

    f = api("POST", "/v1/buildUploadFiles", {"data": {
        "type": "buildUploadFiles",
        "attributes": {"assetType": "ASSET", "fileName": os.path.basename(ipa), "fileSize": size,
                       "uti": "com.apple.ipa"},
        "relationships": {"buildUpload": {"data": {"type": "buildUploads", "id": bu}}},
    }})["data"]
    ops = f["attributes"].get("uploadOperations") or []
    print(f"{len(ops)} parça yüklenecek")

    with open(ipa, "rb") as fh:
        for op in ops:
            fh.seek(op["offset"])
            chunk = fh.read(op["length"])
            headers = {h["name"]: h["value"] for h in op.get("requestHeaders") or []}
            for attempt in range(1, 4):
                req = urllib.request.Request(op["url"], data=chunk, method=op.get("method") or "PUT", headers=headers)
                try:
                    with urllib.request.urlopen(req, timeout=300):
                        break
                except (urllib.error.URLError, TimeoutError) as e:
                    if attempt == 3:
                        sys.exit(f"Parça {op.get('partNumber')} yüklenemedi: {e}")
                    time.sleep(3)

    md5 = hashlib.md5(open(ipa, "rb").read()).hexdigest()
    api("PATCH", f"/v1/buildUploadFiles/{f['id']}", {"data": {
        "type": "buildUploadFiles", "id": f["id"],
        "attributes": {"uploaded": True, "sourceFileChecksums": {"file": {"hash": md5, "algorithm": "MD5"}}},
    }})
    print("Yükleme bitti, Apple işliyor...")

    for _ in range(60):  # en fazla ~15 dk
        time.sleep(15)
        st = api("GET", f"/v1/buildUploads/{bu}")["data"]["attributes"].get("state") or {}
        state = st.get("state")
        print("durum:", state)
        if state == "COMPLETE":
            print("App Store Connect kabul etti.")
            add_to_groups(app_id, build)
            return
        if state == "FAILED":
            errs = "; ".join(f"{e.get('code')}: {e.get('description')}" for e in st.get("errors") or [])
            sys.exit(f"Apple reddetti: {errs or 'ayrıntı yok'}")
    sys.exit("Apple 15 dk içinde sonuç vermedi; App Store Connect'ten bak.")


def add_to_groups(app_id, build):
    """Build işlenince (VALID) uygulamanın internal gruplarına (PO'lar, Team (Expo)...) ekler."""
    path = f"/v1/builds?filter[app]={app_id}&filter[version]={build}&filter[preReleaseVersion.platform]=IOS&limit=1"
    for _ in range(80):  # en fazla ~20 dk
        data = api("GET", path)["data"]
        st = data[0]["attributes"].get("processingState") if data else None
        print("build işleme durumu:", st)
        if st == "VALID":
            break
        if st in ("FAILED", "INVALID"):
            sys.exit(f"Apple build'i işleyemedi: {st}")
        time.sleep(15)
    else:
        sys.exit("Build 20 dk içinde işlenmedi; gruplara App Store Connect'ten elle ekle.")
    b = data[0]
    if b["attributes"].get("usesNonExemptEncryption") is None:
        # Normalde Info.plist'ten gelir (app.config: usesNonExemptEncryption false); yedek olarak.
        api("PATCH", f"/v1/builds/{b['id']}", {"data": {
            "type": "builds", "id": b["id"], "attributes": {"usesNonExemptEncryption": False}}})
    groups = api("GET", f"/v1/apps/{app_id}/betaGroups?limit=50")["data"]
    for g in groups:
        a = g["attributes"]
        if not a.get("isInternalGroup"):
            continue
        if a.get("hasAccessToAllBuilds"):
            # "Tüm build'lere erişim" açık gruplar yeni build'i kendiliğinden alır; API eklemeye izin vermez (422).
            print("otomatik alıyor:", a.get("name"))
            continue
        if api("POST", f"/v1/betaGroups/{g['id']}/relationships/builds",
               {"data": [{"type": "builds", "id": b["id"]}]}, soft=True) is not None:
            print("gruba eklendi:", a.get("name"))


if __name__ == "__main__":
    main()
