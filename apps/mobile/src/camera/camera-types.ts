export type CapturedPhoto = {
  uri: string;
  width: number;
  height: number;
  /** Kameranın bildirdiği biçim (ör. 'jpg'); biçim kontrolünde kullanılır. */
  format?: string;
};

export type CameraCaptureProps = {
  onCapture: (photo: CapturedPhoto) => void;
  onClose: () => void;
  /** Önizleme açıkken true: deklanşör kapanır. */
  paused?: boolean;
};
