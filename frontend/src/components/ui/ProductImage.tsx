import { useState } from 'react';
import { PenIcon } from './Icons';

/** Ảnh sản phẩm; dùng placeholder UI khi API chưa có ảnh (không phải dữ liệu giả). */
export function ProductImage({
  src,
  alt,
  className = '',
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-amber-50 text-indigo-300 ${className}`}
        role="img"
        aria-label={`${alt} (chưa có ảnh)`}
      >
        <PenIcon className="h-10 w-10" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
