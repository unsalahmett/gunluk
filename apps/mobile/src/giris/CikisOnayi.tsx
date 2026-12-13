import GlassSheet from '../ui/glass/GlassSheet';

type Props = {
  gorunur: boolean;
  onOnayla: () => void;
  onVazgec: () => void;
};

// Tasarım: Profil · çıkış onayı. Alttan açılan cam onay penceresi.
export default function CikisOnayi({ gorunur, onOnayla, onVazgec }: Props) {
  return (
    <GlassSheet
      visible={gorunur}
      title="Çıkış yapılsın mı?"
      description="Tekrar girmek için e-postana yeni bir kod gelecek. Kayıtların silinmez."
      confirmLabel="Çıkış yap"
      onConfirm={onOnayla}
      onCancel={onVazgec}
    />
  );
}
