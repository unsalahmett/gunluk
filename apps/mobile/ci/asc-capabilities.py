"""Yalnız fork: uygulamanın kullandığı iOS yeteneklerini Apple'daki bundle id'de açar.

EAS non-interactive build'de yeni bir yetenek (ör. expo-notifications -> Push Notifications) eklenince
mevcut provisioning profile'ı güncellemiyor ve Xcode "profile doesn't include ... capability" diye kırılıyor.
Bu betik yeteneği açar; yeni açtıysa eski App Store profillerini siler ki EAS build sırasında yenisini üretsin.

Kullanım: python3 ci/asc-capabilities.py <bundle_id> PUSH_NOTIFICATIONS [...]
Ortam: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8
"""
import importlib.util
import os
import sys

_spec = importlib.util.spec_from_file_location("asc_upload", os.path.join(os.path.dirname(__file__), "asc-upload.py"))
_asc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_asc)
api = _asc.api


def main():
    bundle, wanted = sys.argv[1], sys.argv[2:]
    res = api("GET", f"/v1/bundleIds?filter[identifier]={bundle}&include=bundleIdCapabilities,profiles&limit=10")
    ids = [b for b in res.get("data", []) if b["attributes"]["identifier"] == bundle]
    if not ids:
        sys.exit(f"Bundle id bulunamadı: {bundle}")
    bid = ids[0]["id"]
    included = res.get("included", [])
    have = {i["attributes"]["capabilityType"] for i in included if i["type"] == "bundleIdCapabilities"}
    added = []
    for cap in wanted:
        if cap in have:
            print(f"{cap} zaten açık.")
            continue
        api("POST", "/v1/bundleIdCapabilities", {"data": {
            "type": "bundleIdCapabilities",
            "attributes": {"capabilityType": cap},
            "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}}},
        }})
        print(f"{cap} açıldı.")
        added.append(cap)
    if added:
        for p in (i for i in included if i["type"] == "profiles"):
            if p["attributes"].get("profileType") == "IOS_APP_STORE":
                api("DELETE", f"/v1/profiles/{p['id']}", soft=True)
                print(f"Eski profil silindi: {p['attributes'].get('name')}")


if __name__ == "__main__":
    main()
