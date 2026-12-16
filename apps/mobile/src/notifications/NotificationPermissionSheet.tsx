// 01 · GNL-7.2-T1: Sistem izin penceresinden önce açılan cam pencere (design-rules §7 · Onay penceresi).
import GlassSheet from '../ui/glass/GlassSheet';

type Props = {
  visible: boolean;
  busy: boolean;
  onAccept: () => void;
  onDecline: () => void;
};

export default function NotificationPermissionSheet({ visible, busy, onAccept, onDecline }: Props) {
  return (
    <GlassSheet
      visible={visible}
      title="Bildirimleri aç"
      description="Kayıt bırakmayı unuttuğunda ve talebine yanıt geldiğinde haber verelim."
      confirmLabel="Bildirimleri aç"
      confirmTone="primary"
      cancelLabel="Şimdi değil"
      onConfirm={onAccept}
      onCancel={onDecline}
      busy={busy}
    />
  );
}
