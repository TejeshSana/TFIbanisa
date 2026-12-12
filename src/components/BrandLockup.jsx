import React from 'react';

export default function BrandLockup({ sub }) {
  return (
    <div className="brand-lockup">
      <span className="brand-star" aria-hidden="true">
        ★
      </span>
      <div>
        <div className="brand-title">TFI BANISA</div>
        {sub && <div className="brand-sub">{sub}</div>}
      </div>
    </div>
  );
}
