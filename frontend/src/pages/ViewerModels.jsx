import React, { useMemo, useState } from 'react'

const API_BASE = 'http://localhost:8000'


export default function ViewerModels({ analytics }) {
  const { stage3, refreshedAt } = analytics

  // クラスターID -> 短い繁體中文名マッピング
  const clusterNameMap = {
    0: '復古可愛',
    1: '角色主題',
    2: '大容量復古',
    3: '家居園藝',
    4: '促銷小物',
  }

  const getClusterLabel = (cluster) => {
    const id = cluster.id != null ? Number(cluster.id) : null
    if (id !== null && clusterNameMap[id]) return clusterNameMap[id]
    return cluster.name || (id !== null ? `Cluster ${id}` : 'Cluster')
  }

  const [tip, setTip] = useState({ show: false, x: 0, y: 0, label: '', value: 0, color: '#000' });
  const [activeIdx, setActiveIdx] = useState(null); // ホバー中のセグメントインデックス
  const maxShare = useMemo(
    () => Math.max(...stage3.clusters.map((cluster) => cluster.share)),
    [stage3.clusters]
  )


  // ★追加: マウスイベントハンドラ
    const onPieMove = (e) => {
    const pie = e.currentTarget
    const rect = pie.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = e.clientX - cx
    const dy = e.clientY - cy
    const radius = Math.min(rect.width, rect.height) / 2
    const dist = Math.hypot(dx, dy)

    if (dist > radius) {
        setTip(t => ({ ...t, show: false }));
        setActiveIdx(null);
        return;
    }

    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    deg = (deg + 90 + 360) % 360; // 0-360度（上から時計回り）

    const idx = pieSegments.segments.findIndex(s => deg >= s.startAngle && deg < s.endAngle);
    const cluster = pieSegments.segments[idx];
    
    if (cluster) {
        const cardRect = pie.parentElement.getBoundingClientRect();
        const x = e.clientX - cardRect.left;
        const y = e.clientY - cardRect.top;
        
        setTip({ 
          show: true, 
          x, 
          y, 
          label: getClusterLabel(cluster), 
          value: cluster.share, // パーセンテージを値として使用
          color: cluster.color 
        });
        setActiveIdx(idx);
    } else {
        setTip(t => ({ ...t, show: false }));
        setActiveIdx(null);
    }
  };

  const onPieLeave = () => {
    setTip(t => ({ ...t, show: false }));
    setActiveIdx(null);
  };
  const keywordCloud = useMemo(() => {
    const pairs = stage3.clusters.flatMap((cluster) =>
      cluster.keywords.map((keyword) => ({
        keyword,
        cluster: cluster.name,
      }))
    )
    return pairs.slice(0, 10)
  }, [stage3.clusters])
  
  // top keywords state per cluster
  const [topKeywords, setTopKeywords] = useState({})

  const fetchTopKeywords = async (clusterId, type = 'qty', asCsv = false) => {
    try {
      // toggle: if already loaded and same type, remove
      if (!asCsv && topKeywords[clusterId] && !topKeywords[clusterId].loading && topKeywords[clusterId].type === type) {
        setTopKeywords((s) => { const c = { ...s }; delete c[clusterId]; return c })
        return
      }
      setTopKeywords((s) => ({ ...s, [clusterId]: { loading: true, items: [], type } }))
      const fmt = asCsv ? '&fmt=csv' : ''
      const url = `${API_BASE}/stage3/cluster/${clusterId}/top-keywords?type=${encodeURIComponent(type)}&limit=12${fmt}`
      if (asCsv) {
        const res = await fetch(url)
        if (!res.ok) {
          const txt = await res.text().catch(() => null)
          alert(`下載熱門關鍵字失敗: ${res.status} ${txt || ''}`)
          return
        }
        const blob = await res.blob()
        const disp = res.headers.get('content-disposition') || ''
        let filename = `cluster_${clusterId}_top_keywords_${type}.csv`
        const m = disp.match(/filename="?([^";]+)"?/) 
        if (m) filename = m[1]
        const link = document.createElement('a')
        link.href = window.URL.createObjectURL(blob)
        link.download = filename
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.URL.revokeObjectURL(link.href)
        return
      }
      const res = await fetch(url)
      if (!res.ok) {
        const txt = await res.text().catch(() => null)
        alert(`取得熱門關鍵字失敗: ${res.status} ${txt || ''}`)
        setTopKeywords((s) => ({ ...s, [clusterId]: { loading: false, items: [] } }))
        return
      }
      const data = await res.json()
      setTopKeywords((s) => ({ ...s, [clusterId]: { loading: false, items: data.results || [], type } }))
    } catch (e) {
      console.error(e)
      alert('取得熱門關鍵字失敗')
      setTopKeywords((s) => ({ ...s, [clusterId]: { loading: false, items: [] } }))
    }
  }

  // global top keywords (全體排行)
  const [topKeywordsGlobal, setTopKeywordsGlobal] = useState({ loading: false, items: [], type: 'qty' })

  const fetchTopKeywordsGlobal = async (type = 'qty', asCsv = false) => {
    try {
      // toggle: if same type loaded, clear
      if (!asCsv && topKeywordsGlobal && !topKeywordsGlobal.loading && topKeywordsGlobal.type === type && topKeywordsGlobal.items && topKeywordsGlobal.items.length > 0) {
        setTopKeywordsGlobal({ loading: false, items: [], type })
        return
      }
      setTopKeywordsGlobal({ loading: true, items: [], type })
      const fmt = asCsv ? '&fmt=csv' : ''
      const url = `${API_BASE}/stage3/top-keywords?type=${encodeURIComponent(type)}&limit=20${fmt}`
      if (asCsv) {
        const res = await fetch(url)
        if (!res.ok) {
          const txt = await res.text().catch(() => null)
          alert(`下載全體熱門關鍵字失敗: ${res.status} ${txt || ''}`)
          return
        }
        const blob = await res.blob()
        const disp = res.headers.get('content-disposition') || ''
        let filename = `top_keywords_global_${type}.csv`
        const m = disp.match(/filename="?([^";]+)"?/) 
        if (m) filename = m[1]
        const link = document.createElement('a')
        link.href = window.URL.createObjectURL(blob)
        link.download = filename
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.URL.revokeObjectURL(link.href)
        setTopKeywordsGlobal((s) => ({ ...s, loading: false }))
        return
      }

      const res = await fetch(url)
      if (!res.ok) {
        const txt = await res.text().catch(() => null)
        alert(`取得全體熱門關鍵字失敗: ${res.status} ${txt || ''}`)
        setTopKeywordsGlobal({ loading: false, items: [], type })
        return
      }
      const data = await res.json()
      setTopKeywordsGlobal({ loading: false, items: data.results || [], type })
    } catch (e) {
      console.error(e)
      alert('取得全體熱門關鍵字失敗')
      setTopKeywordsGlobal({ loading: false, items: [], type })
    }
  }
  // frontend/src/pages/ViewerModels.jsx の useMemo ブロックの下あたりに追加

  // ★追加★ 円グラフのセグメントと背景スタイルを計算するヘルパー
  const pieSegments = useMemo(() => {
    let start = 0
    // 5つのクラスターに割り当てる固定色
    const colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#a855f7'] 
    
    const segments = stage3.clusters.map((cluster, i) => {
      const angle = (cluster.share / 100) * 360
      const end = start + angle
      const color = colors[i % colors.length]
      
      const segmentStyle = `${color} ${start}deg ${end}deg`
      // 角度情報も保持しておく（ツールチップ判定で使用）
      const seg = {
        ...cluster,
        color,
        startAngle: start,
        endAngle: end,
        styleSegment: segmentStyle
      }
      start = end
      return seg
    })
    
    const backgroundStyle = `conic-gradient(${segments.map(s => s.styleSegment).join(', ')})`
    
    return { segments, backgroundStyle }
  }, [stage3.clusters])

  return (
    <div className="page-inner full models-layout stage3-layout">
      <section className="models-section">
        <div className="models-section-head">
          <div>
            <p className="models-eyebrow">Stage 3 · 商品分群</p>
            <h2 className="models-title">商品分群結果（{stage3.clusters.length} 類）</h2>
          </div>
        </div>
        <div className="models-grid">
          {stage3.clusters.map((cluster) => (
            <article key={cluster.id} className="models-card card-hoverable">
              <header className="models-card-head" style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                <div>
                  <span className="badge">Cluster {cluster.id}</span>
                  <h3 style={{marginTop: 4}}>{getClusterLabel(cluster)}</h3>
                </div>
                <div>
                  <a
                    className="download-link"
                    href={`/stage3/cluster/${cluster.id}/download`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="下載此群組的所有商品為CSV格式"
                    style={{textDecoration: 'none', color: 'inherit'}}
                    aria-label={`Download cluster ${getClusterLabel(cluster)}`}
                  >
                    {/* simple download icon */}
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M12 3v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M8 11l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M21 21H3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </a>
                </div>
              </header>
              <div className="models-chip-row">
                {cluster.keywords.map((keyword) => (
                  <span key={`${cluster.id}-${keyword}`} className="chip">
                    {keyword}
                  </span>
                ))}
              </div>
              <div className="models-progress" role="img" aria-label="cluster share">
                <div
                  className="models-progress-bar"
                  style={{
                    width: `${(cluster.share / maxShare) * 100}%`,
                  }}
                />
              </div>
              <div className="models-meta-row">
                <span>Top SKU {cluster.topSkus}</span>
                <span>退貨率 {cluster.returnRate}%</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="models-section models-section--compact cluster-analytics">

        <div className="cluster-visuals">
          {/* 【修正】円グラフコンポーネントに置き換え */}
          <div className="segment-pie card-hoverable" style={{ position: 'relative' }}>
            <div className="cluster-bars-head">
              <h3>商品分群規模分佈</h3>
              <p className="models-subtitle">（總共 {stage3.clusters.length} 群）</p>
              <p style={{ marginTop: 6, fontSize: '0.85em', color: 'var(--muted)' }}>註：此比例代表屬於該叢集的產品數量比率（與Top SKU數量或銷售額比例不同）。</p>
            </div>
            
            {/* 円グラフ本体: SVG でセグメントを個別に描画してホバーで拡大 */}
            <div style={{ display: 'flex', justifyContent: 'center', position: 'relative' }}>
              <svg
                width="160"
                height="160"
                viewBox="0 0 160 160"
                role="img"
                aria-label="商品分群比率円グラフ"
                style={{ overflow: 'visible' }}
              >
                {pieSegments.segments.map((s, i) => {
                  const cx = 80
                  const cy = 80
                  const outerR = 80
                  const innerR = 56 // matches CSS inset

                  const start = s.startAngle
                  const end = s.endAngle
                  const largeArc = end - start > 180 ? 1 : 0

                  const polarToCartesian = (cX, cY, r, angleDeg) => {
                    const rad = ((angleDeg - 90) * Math.PI) / 180.0
                    return {
                      x: cX + r * Math.cos(rad),
                      y: cY + r * Math.sin(rad),
                    }
                  }

                  const outerStart = polarToCartesian(cx, cy, outerR, start)
                  const outerEnd = polarToCartesian(cx, cy, outerR, end)
                  const innerStart = polarToCartesian(cx, cy, innerR, start)
                  const innerEnd = polarToCartesian(cx, cy, innerR, end)

                  const d = [
                    `M ${cx} ${cy}`,
                    `L ${outerStart.x} ${outerStart.y}`,
                    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
                    `L ${innerEnd.x} ${innerEnd.y}`,
                    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
                    'Z',
                  ].join(' ')

                  // explode effect: when active, translate outward along bisector
                  const mid = (start + end) / 2
                  const midRad = ((mid - 90) * Math.PI) / 180.0
                  const offset = i === activeIdx ? 8 : 0
                  const tx = Math.cos(midRad) * offset
                  const ty = Math.sin(midRad) * offset

                  return (
                    <path
                      key={s.id}
                      d={d}
                      fill={s.color}
                      stroke="#fff"
                      strokeWidth="0.5"
                      transform={`translate(${tx}, ${ty})`}
                      onMouseEnter={(e) => {
                        const cardRect = e.currentTarget.ownerSVGElement.parentElement.getBoundingClientRect()
                        const x = e.clientX - cardRect.left
                        const y = e.clientY - cardRect.top
                        setTip({ show: true, x, y, label: getClusterLabel(s), value: s.share, color: s.color })
                        setActiveIdx(i)
                      }}
                      onMouseMove={(e) => {
                        const cardRect = e.currentTarget.ownerSVGElement.parentElement.getBoundingClientRect()
                        const x = e.clientX - cardRect.left
                        const y = e.clientY - cardRect.top
                        setTip((t) => ({ ...t, x, y }))
                      }}
                      onMouseLeave={() => {
                        setTip((t) => ({ ...t, show: false }))
                        setActiveIdx(null)
                      }}
                      style={{ transition: 'transform .15s ease' }}
                    />
                  )
                })}
              </svg>

              {/* ツールチップ */}
              {tip.show && (
                <div
                  className="pie-tooltip"
                  style={{
                    position: 'absolute',
                    left: tip.x + 8,
                    top: tip.y + 8,
                    background: '#fff',
                    padding: '6px 8px',
                    borderRadius: 6,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                    pointerEvents: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{tip.label}</div>
                  <div style={{ fontSize: '0.85em' }}>{tip.value}%</div>
                </div>
              )}
            </div>

            {/* 凡例と詳細リスト */}
            <ul className="segment-pie-legend">
              {pieSegments.segments.map((cluster, i) => (
                <li key={cluster.id} className={i === activeIdx ? 'legend-active' : ''}>
                    <div className="legend-name">
                    <span className="legend-color" style={{ backgroundColor: cluster.color }} />
                    {getClusterLabel(cluster)}
                  </div>
                  <div className="legend-stats">
                    <strong>{cluster.share}%</strong> 
                    <small>| Avg Price: £{cluster.avgPrice.toLocaleString()}</small>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {/* --- ここから右側のパネル --- */}
          <div className="keyword-cloud card-hoverable">
            <div className="cluster-bars-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3>熱門關鍵字（全體）</h3>
                <small style={{ color: 'var(--muted)' }}>依 數量 / 銷售額 排序，顯示全商品的總排行</small>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => fetchTopKeywordsGlobal('qty')}
                  title="數量排行"
                  style={{ padding: '6px 8px', borderRadius: 6, background: topKeywordsGlobal.type === 'qty' ? '#eef2ff' : 'transparent', border: '1px solid #e6e9ef', cursor: 'pointer' }}
                >
                  數量排行
                </button>
                <button
                  type="button"
                  onClick={() => fetchTopKeywordsGlobal('revenue')}
                  title="銷售額排行"
                  style={{ padding: '6px 8px', borderRadius: 6, background: topKeywordsGlobal.type === 'revenue' ? '#eef2ff' : 'transparent', border: '1px solid #e6e9ef', cursor: 'pointer' }}
                >
                  銷售額排行
                </button>
                <button
                  type="button"
                  onClick={() => fetchTopKeywordsGlobal(topKeywordsGlobal.type || 'qty', true)}
                  title="CSV 下載"
                  style={{ padding: '6px 8px', borderRadius: 6, background: 'transparent', border: '1px solid #e6e9ef', cursor: 'pointer' }}
                >
                  下載 CSV
                </button>
              </div>
            </div>

            <div style={{ marginTop: 8 }}>
              {topKeywordsGlobal.loading ? (
                <div style={{ padding: 12 }}>載入中…</div>
              ) : (
                <ol style={{ margin: 0, paddingLeft: 18 }}>
                  {(topKeywordsGlobal.items && topKeywordsGlobal.items.length > 0) ? (
                    topKeywordsGlobal.items.map((it, idx) => (
                      <li key={`global-kw-${idx}`} style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <div style={{ fontWeight: 700 }}>{it.keyword}</div>
                          <div style={{ fontSize: 12, color: '#6b7280' }}>{topKeywordsGlobal.type === 'qty' ? `數量 ${it.quantity}` : `銷售 £${Number(it.revenue).toLocaleString()}`} ・ {it.pct}%</div>
                        </div>
                        <div style={{ minWidth: 90, textAlign: 'right', color: '#374151', fontWeight: 600 }}>{idx + 1}</div>
                      </li>
                    ))
                  ) : (
                    <div style={{ padding: 12, color: 'var(--muted)' }}>尚未載入排行；請按上方按鈕以取得全體熱門關鍵字。</div>
                  )}
                </ol>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
