declare module 'next/image' {
  import type { ComponentType, ImgHTMLAttributes } from 'react';
  export interface ImageProps extends ImgHTMLAttributes<HTMLImageElement> {
    src: string;
    alt?: string;
    fill?: boolean;
    priority?: boolean;
    unoptimized?: boolean;
    width?: number | string;
    height?: number | string;
  }
  const Image: ComponentType<ImageProps>;
  export default Image;
}

declare module 'next/link' {
  import type { ComponentType, AnchorHTMLAttributes } from 'react';
  export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
    href: string;
  }
  const Link: ComponentType<LinkProps>;
  export default Link;
}
