import React, { useMemo, useState } from 'react';
import { Download, Heart, Search, Trash2, Images, Repeat } from 'lucide-react';
import { getDownloadUrl } from '../api/client';

export default function GalleryView({
  history,
  models,
  onOpenDetail,
  onToggleFavorite,
  onDelete,
  onReuseParams,
}) {
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [modelFilter, setModelFilter] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      if (modelFilter !== 'all' && item.model_id !== modelFilter) return false;
      if (favoritesOnly && !item.favorite) return false;
      if (q) {
        const hay = `${item.prompt} ${item.effective_prompt} ${item.model_name} ${item.style_id} ${item.seed}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [history, search, modeFilter, modelFilter, favoritesOnly]);

  return (
    <div>
      <div className="panel-card" style={{ marginBottom: 18 }}>
        <div className="gallery-toolbar" style={{ marginBottom: 0 }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 420 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              className="text-input"
              style={{ paddingLeft: 36 }}
              placeholder="Search prompts, styles, models, or seeds..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="btn-group" style={{ alignItems: 'center' }}>
            <select
              className="select-input"
              style={{ width: 'auto', padding: '8px 12px' }}
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
            >
              <option value="all">All Modes</option>
              <option value="txt2img">Text-to-Image</option>
              <option value="img2img">Image-to-Image</option>
            </select>

            <select
              className="select-input"
              style={{ width: 'auto', padding: '8px 12px' }}
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
            >
              <option value="all">All Models</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`btn btn-sm ${favoritesOnly ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFavoritesOnly((v) => !v)}
            >
              <Heart size={13} fill={favoritesOnly ? '#fff' : 'none'} /> Favorites
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel-card" style={{ textAlign: 'center', padding: '56px 24px' }}>
          <Images size={38} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
          <div style={{ fontSize: 16, fontWeight: 600 }}>No generations found</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            {history.length === 0
              ? 'Generate your first image in the Studio tab — every render is automatically saved here with full metadata.'
              : 'Try clearing your search or filter criteria.'}
          </div>
        </div>
      ) : (
        <div className="gallery-grid">
          {filtered.map((item) => (
            <article key={item.id} className="gallery-card">
              <div className="gallery-img-wrap" onClick={() => onOpenDetail(item)}>
                <img src={item.image_url} alt={item.prompt} loading="lazy" />
                <div className="gallery-badges">
                  <span className="badge">{item.mode}</span>
                  {item.style_id !== 'none' && <span className="badge">{item.style_id}</span>}
                </div>
              </div>

              <div className="gallery-body">
                <p className="gallery-prompt" title={item.prompt}>
                  {item.prompt}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                  <span>{item.model_name}</span>
                  <span>·</span>
                  <span className="mono">seed {item.seed}</span>
                  <span>·</span>
                  <span>{item.generation_time_sec}s</span>
                </div>

                <div className="gallery-footer">
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '5px 8px' }}
                      onClick={() => onToggleFavorite(item)}
                      title="Toggle favorite"
                    >
                      <Heart
                        size={13}
                        fill={item.favorite ? '#f43f5e' : 'none'}
                        color={item.favorite ? '#f43f5e' : 'currentColor'}
                      />
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '5px 8px' }}
                      onClick={() => onReuseParams(item)}
                      title="Reuse parameters in Studio"
                    >
                      <Repeat size={13} />
                    </button>
                    <a
                      href={getDownloadUrl(item)}
                      download={item.filename || `diffustudio_${item.id}.png`}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '5px 8px', textDecoration: 'none' }}
                      title="Download PNG with embedded metadata"
                    >
                      <Download size={13} />
                    </a>
                  </div>

                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    style={{ padding: '5px 8px' }}
                    onClick={() => onDelete(item.id)}
                    title="Delete image"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
