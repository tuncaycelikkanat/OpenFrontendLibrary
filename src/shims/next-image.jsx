import React from 'react';

export default function NextImage({ src, alt, fill, width, height, className, ...props }) {
  const style = fill 
    ? { position: 'absolute', height: '100%', width: '100%', inset: 0, objectFit: 'cover', color: 'transparent' } 
    : {};
    
  return (
    <img 
      src={src} 
      alt={alt || ''} 
      width={width} 
      height={height} 
      className={className}
      style={{ ...style, ...props.style }}
      {...props} 
    />
  );
}
