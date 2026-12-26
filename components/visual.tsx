import Image from "next/image";

export function Visual({ image, alt, sizes, className = "", preload = false }: {
  image: string;
  alt: string;
  sizes: string;
  className?: string;
  preload?: boolean;
}) {
  return <span className={`visual ${className}`}><Image src={image.startsWith("/") || image.startsWith("https://") ? image : `/images/${image}.webp`} alt={alt} sizes={sizes} fill preload={preload} /></span>;
}

