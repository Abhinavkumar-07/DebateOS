import { useEffect } from 'react'

/* Skeleton loading states — shimmer animation via CSS class */

function useShimmerStyle() {
  useEffect(() => {
    if (document.getElementById('skeleton-style')) return
    const style = document.createElement('style')
    style.id = 'skeleton-style'
    style.textContent = `
      @keyframes shimmer {
        0%   { opacity: 0.4; }
        50%  { opacity: 0.8; }
        100% { opacity: 0.4; }
      }
      .skeleton-box {
        background: rgba(255,255,255,0.06);
        border-radius: 6px;
        animation: shimmer 1.5s ease-in-out infinite;
      }
    `
    document.head.appendChild(style)
  }, [])
}

function SkeletonBox({ width = '100%', height = 16, style = {} }) {
  return (
    <div
      className="skeleton-box"
      style={{ width, height, borderRadius: 6, ...style }}
    />
  )
}

export function DebateSkeleton() {
  useShimmerStyle()
  return (
    <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <SkeletonBox height={8} style={{ borderRadius: 99 }} />
        <SkeletonBox height={8} style={{ borderRadius: 99 }} />
        <SkeletonBox height={8} style={{ borderRadius: 99 }} />
      </div>
      {[1, 2].map(i => (
        <div key={i} style={{ display: 'flex', gap: 10 }}>
          <SkeletonBox width={32} height={32} style={{ borderRadius: '50%', flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <SkeletonBox height={14} width="90%" />
            <SkeletonBox height={14} width="75%" />
            <SkeletonBox height={11} width="60%" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function CardSkeleton({ count = 3 }) {
  useShimmerStyle()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #1a1a2e', borderRadius: 12, padding: '14px 18px', display: 'flex', gap: 12, alignItems: 'center' }}>
          <SkeletonBox width={28} height={28} style={{ borderRadius: '50%', flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
            <SkeletonBox height={13} width={`${60 + i * 10}%`} />
            <SkeletonBox height={11} width="40%" />
          </div>
          <SkeletonBox width={60} height={22} style={{ borderRadius: 99, flexShrink: 0 }} />
        </div>
      ))}
    </div>
  )
}

export function ProfileSkeleton() {
  useShimmerStyle()
  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '32px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #1a1a2e', borderRadius: 20, padding: '40px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <SkeletonBox width={120} height={72} style={{ borderRadius: 8 }} />
        <SkeletonBox width={180} height={14} />
        <SkeletonBox width={240} height={32} style={{ borderRadius: 99 }} />
        <SkeletonBox width={320} height={6} style={{ borderRadius: 99 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {[1,2,3,4].map(i => (
          <div key={i} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #1a1a2e', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <SkeletonBox width={50} height={28} />
            <SkeletonBox width={80} height={11} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function TrendingSkeleton() {
  return <CardSkeleton count={6} />
}