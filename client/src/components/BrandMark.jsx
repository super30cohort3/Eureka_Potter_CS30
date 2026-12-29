import React from 'react';

export function BrandMark({ small = false }) {
  return (
    <div className={`brand-lockup ${small ? 'brand-lockup--small' : ''}`}>
      <img className="brand-symbol" src="/eureka-emblem.png" alt="EUREKA interlocking letter emblem" />
      <span className="brand-word">EUREKA</span>
    </div>
  );
}
