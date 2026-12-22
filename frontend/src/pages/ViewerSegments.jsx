import React from 'react'

const API_BASE = 'http://localhost:8000'

const formatCurrency = (value) => {
  if (value === null || value === undefined) return '-'
  return `£${typeof value === 'number' ? value.toLocaleString() : value}`
}

const formatFrequency = (freq) => {
  if (freq === null || freq === undefined) return '-'
  const f = typeof freq === 'string' ? parseFloat(freq) : freq
  return isNaN(f) ? '-' : `${f.toFixed(1)} 件`
}

export default function ViewerSegments({ analytics, monthLabel }) {
  const { stage4 } = analytics

  // クラスターID -> 短い繁體中文名マッピング
  const clusterNameMap = {
    0: '復古可愛',
    1: '角色主題',
    2: '大容量復古',
    3: '家居園藝',
    4: '促銷小物',
  }

  const getClusterLabel = (segment) => {
    const id = segment.clusterId != null ? Number(segment.clusterId) : null
    if (id !== null && clusterNameMap[id] ) return clusterNameMap[id]
    return segment.name || (id !== null ? `Cluster ${id}` : 'Cluster')
  }

  // 短いマーケティングアドバイス（繁體中文）
  const adviceShortMap = {
    0: '愛好收藏與裝飾，建議以情感行銷與限量組合吸引回購。',
    1: '粉絲導向產品，建議使用社群互動與聯名活動提升黏著度。',
    2: '重視收納與容量，建議強調實用場景與組合銷售。',
    3: '大型家居類商品，建議搭配安裝教學與分期促銷。',
    4: '低價消耗品，建議快閃促銷與優惠券驅動購買。',
  }

  // 詳細なアドバイス（各フィールドを持つオブジェクト）
  const adviceDetailMap = {
    0: {
      channels: '社群廣告、IG貼文、KOL合作',
      message: '以可愛復古風視覺為主，強調情感、限量與收集價值。',
      offer: '限時折扣、組合包（買二送一）',
      timing: '節慶、生日檔期',
      tactical: '提供建立收藏頁面與會員回饋，推薦搭配飾品。'
    },
    1: {
      channels: '粉絲社團、LINE、Instagram、精準再行銷',
      message: '以角色故事與周邊概念建立連結，推動粉絲活動。',
      offer: '限量贈品、預購優惠',
      timing: '新品、聯名、影劇檔期',
      tactical: '舉辦粉絲抽獎或社群貼文挑戰，提高互動率。'
    },
    2: {
      channels: 'Google 購物、EDM、比較型廣告',
      message: '強調大容量、耐用與多場景使用（旅行/收納）。',
      offer: '免運、滿額折扣',
      timing: '開學、換季、搬家季節',
      tactical: '在商品頁加入情境圖與收納示範影片。'
    },
    3: {
      channels: 'YouTube 教學、部落客、門市展示',
      message: '突出組裝便利、耐用與空間搭配建議。',
      offer: '分期、安裝折扣、組合優惠',
      timing: '春季、家庭改善檔期',
      tactical: '提供安裝教學影片與現場示範，提高信任度。'
    },
    4: {
      channels: '快速促銷、社群貼文、折扣碼推播',
      message: '突出低價實用、快速補貨與場景應用（派對/贈品）。',
      offer: '限時折扣、買多優惠',
      timing: '大型促銷、活動季',
      tactical: '採用倒數計時與限量庫存顯示，促進衝動購買。'
    }
  }

  const safeNum = (v) => (v === null || v === undefined ? 0 : Number(v))

  const normalizePeriod = (label) => {
    if (!label) return ''
    if (/^\d{4}-\d{2}-\d{2}$/.test(label)) return label.slice(0, 7)
    if (/^\d{4}-\d{2}$/.test(label) || /^\d{4}$/.test(label)) return label
    return ''
  }

  const downloadSegment = async (clusterId) => {
    try {
      const p = normalizePeriod(monthLabel)
      const periodQuery = p ? `?period=${encodeURIComponent(p)}` : ''
      const url = `${API_BASE}/stage4/segment/${clusterId}/download${periodQuery}`
      const res = await fetch(url)
      if (!res.ok) {
        const txt = await res.text().catch(() => null)
        alert(`ダウンロードに失敗しました: ${res.status} ${txt || ''}`)
        return
      }
      const blob = await res.blob()
      const disp = res.headers.get('content-disposition') || ''
      let filename = `segment_${clusterId}_customers.csv`
      const m = disp.match(/filename="?([^";]+)"?/)
      if (m) filename = m[1]
      const link = document.createElement('a')
      link.href = window.URL.createObjectURL(blob)
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(link.href)
    } catch (e) {
      console.error(e)
      alert('ダウンロードに失敗しました')
    }
  }

  const [topProducts, setTopProducts] = React.useState({})

  const fetchTopProducts = async (clusterId, type = 'revenue', asCsv = false) => {
    try {
      // Toggle: 如果已經展開且為同一類型，則關閉
      if (!asCsv && topProducts[clusterId] && !topProducts[clusterId].loading && topProducts[clusterId].type === type) {
        setTopProducts((s) => {
          const copy = { ...s }
          delete copy[clusterId]
          return copy
        })
        return
      }

      const p = normalizePeriod(monthLabel)
      const periodQuery = p ? `&period=${encodeURIComponent(p)}` : ''
      const fmt = asCsv ? '&fmt=csv' : ''
      const url = `${API_BASE}/stage4/segment/${clusterId}/top-products?type=${encodeURIComponent(type)}&limit=20${periodQuery}${fmt}`

      if (asCsv) {
        // 直接下載 CSV
        const res = await fetch(url)
        if (!res.ok) {
          const txt = await res.text().catch(() => null)
          alert(`下載熱門商品失敗: ${res.status} ${txt || ''}`)
          return
        }
        const blob = await res.blob()
        const disp = res.headers.get('content-disposition') || ''
        let filename = `segment_${clusterId}_top_products_${type}.csv`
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

      // inline 顯示
      setTopProducts((s) => ({ ...s, [clusterId]: { loading: true, items: [], type } }))
      const res = await fetch(url)
      if (!res.ok) {
        const txt = await res.text().catch(() => null)
        alert(`取得熱門商品失敗: ${res.status} ${txt || ''}`)
        setTopProducts((s) => ({ ...s, [clusterId]: { loading: false, items: [] } }))
        return
      }
      const data = await res.json()
      setTopProducts((s) => ({ ...s, [clusterId]: { loading: false, items: data.results || [], type } }))
    } catch (e) {
      console.error(e)
      alert('取得熱門商品失敗')
      setTopProducts((s) => ({ ...s, [clusterId]: { loading: false, items: [] } }))
    }
  }


  const metricCards = [
    {
      icon: '📦',
      label: '月交易數',
      value: (safeNum(stage4.metrics?.monthlyTxn) || 3245).toLocaleString(),
      sub: '期間内合計',
    },
    {
      icon: '🎯',
      label: '平均購物籃金額',
      value: `£${(safeNum(stage4.metrics?.avgBasket) || 250).toLocaleString()}`,
      sub: '全顧客平均',
    },
    {
      icon: '🔁',
      label: '回購天數',
      value: `${safeNum(stage4.metrics?.repeatDays) || 21} 日`,
      sub: '平均購購間隔',
    },
  ]

  return (
    <div className="page-inner full models-layout stage4-layout">
      <section className="models-section">
        <div className="models-section-head stage4-section-head">
          <div>
            <p className="models-eyebrow">Stage 4 · 客群分層</p>
            <h2 className="models-title">顧客分群分析（{monthLabel}）</h2>
            <p className="models-subtitle">
              訓練: {(safeNum(stage4.metrics?.trainRows) || 0).toLocaleString()} 件 | 測試:{' '}
              {(safeNum(stage4.metrics?.testRows) || 0).toLocaleString()} 件 | Silhouette:{' '}
              {(safeNum(stage4.metrics?.silhouette) || 0).toFixed(3)}
            </p>

          </div>
        </div>

        <div className="segment-board segment-board--expanded">
          {stage4.segments && stage4.segments.length > 0 ? (
            stage4.segments.map((segment) => (
              <div key={`${segment.clusterId ?? segment.name}`} className="segment-row">
                {/* segment-meta: left=details, right=advice */}
                <div className="segment-meta" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div className="segment-meta-head" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ color: segment.color || '#2563eb', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ display: 'inline-block' }}>{getClusterLabel(segment)}</span>
                        <button
                          type="button"
                          onClick={() => downloadSegment(segment.clusterId)}
                          title="CSVダウンロード"
                          aria-label={`Download CSV for ${getClusterLabel(segment)}`}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 4,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                            <path d="M12 3v10" stroke={segment.color || '#2563eb'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            <path d="M8 11l4 4 4-4" stroke={segment.color || '#2563eb'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            <path d="M21 21H3" stroke={segment.color || '#2563eb'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </button>
                      </h3>
                      <span className="segment-share" style={{ backgroundColor: (segment.color || '#2563eb') + '20', marginLeft: 6 }}>
                        {segment.share ?? 0}% ({safeNum(segment.count) || 0} 人)
                      </span>
                    </div>

                    <p className="segment-stats">
                      客單價 {formatCurrency(segment.avgBasket)} · {formatFrequency(segment.frequency)}
                    </p>
                    <p className="segment-story">{segment.story || '詳細分群資訊'}</p>
                    <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() => fetchTopProducts(segment.clusterId, 'revenue', false)}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        銷售額排行
                      </button>
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() => fetchTopProducts(segment.clusterId, 'qty', false)}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        數量排行
                      </button>
                      <button
                        type="button"
                        className="btn btn-small"
                        onClick={() => fetchTopProducts(segment.clusterId, 'revenue', true)}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                      >
                        CSV 下載
                      </button>
                    </div>
                    <div className="segment-tags" aria-label="偏好商品類型">
                      {segment.focusProducts && segment.focusProducts.length > 0 ? (
                        segment.focusProducts.map((tag) => (
                          <span key={`${getClusterLabel(segment)}-${tag}`} className="segment-tag">
                            {tag}
                          </span>
                        ))
                      ) : (
                        <span className="segment-tag">-</span>
                      )}
                    </div>

                    {/* Top products display */}
                    {topProducts[segment.clusterId] && (
                      <div style={{ marginTop: 8, padding: 8, border: '1px solid #eee', borderRadius: 6, background: '#fff', position: 'relative' }}>
                        <button
                          type="button"
                          onClick={() => setTopProducts((s) => { const c = { ...s }; delete c[segment.clusterId]; return c })}
                          aria-label="關閉"
                          title="關閉"
                          style={{ position: 'absolute', right: 8, top: 8, border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 14 }}
                        >
                          ×
                        </button>
                        {topProducts[segment.clusterId].loading ? (
                          <div>讀取中…</div>
                        ) : (
                          <div>
                            <strong>{topProducts[segment.clusterId].type === 'qty' ? '數量排行' : '銷售額排行'}</strong>
                            <ul style={{ margin: '6px 0 0 12px', padding: 0 }}>
                              {topProducts[segment.clusterId].items && topProducts[segment.clusterId].items.length > 0 ? (
                                topProducts[segment.clusterId].items.slice(0, 10).map((it, idx) => (
                                  <li key={idx} style={{ listStyle: 'disc', marginBottom: 4 }}>
                                    <span style={{ fontWeight: 600 }}>{it.product}</span>
                                    <span style={{ marginLeft: 8, color: '#6b7280' }}>數量: {it.quantity}</span>
                                    <span style={{ marginLeft: 8, color: '#6b7280' }}>銷售: £{Number(it.revenue).toLocaleString()}</span>
                                  </li>
                                ))
                              ) : (
                                <li style={{ listStyle: 'none', color: '#9ca3af' }}>無資料</li>
                              )}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 簡短な行銷アドバイスボックス（右カラム） */}
                  <div style={{ width: 280, minWidth: 220 }}>
                    <div style={{ border: '1px solid #eef2f6', padding: 12, borderRadius: 8, background: '#fbfdff' }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{getClusterLabel(segment)}</div>
                      {
                        (() => {
                          const id = segment.clusterId != null ? Number(segment.clusterId) : null
                          const adv = adviceDetailMap[id] || null
                          if (!adv) {
                            return (
                              <div style={{ marginTop: 8, fontSize: 13, color: '#374151' }}>{adviceShortMap[id] || '建議：根據此族群特性，採用精準行銷策略。'}</div>
                            )
                          }
                          return (
                            <div style={{ marginTop: 8, fontSize: 13, color: '#374151' }}>
                              <div><strong>投放渠道：</strong>{adv.channels}</div>
                              <div style={{ marginTop: 6 }}><strong>訴求內容：</strong>{adv.message}</div>
                              <div style={{ marginTop: 6 }}><strong>推薦優惠：</strong>{adv.offer}</div>
                              <div style={{ marginTop: 6 }}><strong>時機：</strong>{adv.timing}</div>
                              <div style={{ marginTop: 6, color: '#6b7280' }}><strong>戰術建議：</strong>{adv.tactical}</div>
                            </div>
                          )
                        })()
                      }
                    </div>
                  </div>
                </div>
                <div
                  className="segment-bar"
                  aria-hidden
                  style={{ backgroundColor: segment.color + '40' }}
                >
                  <span
                    style={{
                      width: `${segment.share ?? 0}%`,
                      backgroundColor: segment.color || '#2563eb',
                    }}
                  />
                </div>
                <div className={`segment-trend ${(segment.trend || 0) >= 0 ? 'up' : 'down'}`}>
                  <strong>
                    {(segment.trend || 0) >= 0 ? `+${segment.trend || 0}%` : `${segment.trend || 0}%`}
                  </strong>
                  <small>{segment.trendLabel || '-'}</small>
                </div>
              </div>
            ))
          ) : (
            <div style={{ padding: '20px', textAlign: 'center', color: '#9ca3af' }}>
              <p>找不到分群資料</p>
            </div>
          )}
        </div>
      </section>

      <section className="models-section models-section--compact segment-visuals">
        <div className="segment-cards">
          <div className="segment-metrics card-hoverable">
            {metricCards.map((card) => (
              <div key={card.label} className="metric-card">
                <span className="metric-icon" aria-hidden>
                  {card.icon}
                </span>
                <div>
                  <p>{card.label}</p>
                  <strong>{card.value}</strong>
                  <span>{card.sub}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

    </div>
  )
}
