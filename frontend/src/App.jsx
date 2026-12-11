import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  cancelJob,
  deleteHistoryRecord,
  enhancePrompt,
  fetchConfig,
  fetchHealth,
  fetchHistory,
  fileToDataUrl,
  generateImg2Img,
  generateImg2ImgCloud,
  generateTxt2Img,
  getStoredHfToken,
  loadCloudHistory,
  preloadModel,
  saveCloudHistory,
  setFavorite,
  setStoredHfToken,
  subscribeProgress,
  unloadModel,
} from './api/client';
import Header from './components/Header';
import PromptPanel from './components/PromptPanel';
import Img2ImgUploader from './components/Img2ImgUploader';
import ParametersPanel from './components/ParametersPanel';
import CanvasStage from './components/CanvasStage';
import GalleryView from './components/GalleryView';
import ImageDetailModal from './components/ImageDetailModal';
import ArchitectureView from './components/ArchitectureView';

function createJobId() {
  return `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('studio');
  const [mode, setMode] = useState('txt2img'); // 'txt2img' | 'img2img'

  // Backend metadata & telemetry
  const [health, setHealth] = useState(null);
  const [config, setConfig] = useState({
    models: [],
    schedulers: [],
    aspect_ratios: [],
    style_presets: [],
    negative_templates: [],
    sample_prompts: [],
    default_model_id: 'sd-turbo',
  });
  const [history, setHistory] = useState([]);

  // Cloud HF Token state (only used when deployed in Cloud mode without server HF_TOKEN)
  const [hfToken, setHfToken] = useState(() => getStoredHfToken());
  const [tokenInput, setTokenInput] = useState(() => getStoredHfToken());
  const [showTokenPanel, setShowTokenPanel] = useState(false);

  // Form parameters
  const [prompt, setPrompt] = useState(
    'a futuristic glass conservatory on Mars filled with glowing bioluminescent plants, golden hour light rays'
  );
  const [negativePrompt, setNegativePrompt] = useState(
    'blurry, lowres, worst quality, watermark, signature, text, deformed'
  );
  const [styleId, setStyleId] = useState('cinematic');
  const [modelId, setModelId] = useState('sd-turbo');
  const [scheduler, setScheduler] = useState('euler_a');
  const [width, setWidth] = useState(512);
  const [height, setHeight] = useState(512);
  const [steps, setSteps] = useState(4);
  const [guidanceScale, setGuidanceScale] = useState(0.0);
  const [numImages, setNumImages] = useState(1);
  const [seed, setSeed] = useState('');

  // Img2Img source state
  const [sourceFile, setSourceFile] = useState(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState('');
  const [strength, setStrength] = useState(0.65);

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState(null);
  const [progress, setProgress] = useState(null);
  const [batchImages, setBatchImages] = useState([]);
  const [activeImage, setActiveImage] = useState(null);
  const [detailRecord, setDetailRecord] = useState(null);

  // Utility states
  const [enhancing, setEnhancing] = useState(false);
  const [preloading, setPreloading] = useState(false);
  const [unloading, setUnloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const sseCleanupRef = useRef(null);
  const cloudTimerRef = useRef(null);

  const isCloudMode = health?.runtime_mode === 'cloud';
  const hasCloudToken = Boolean(health?.has_server_hf_token || hfToken);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await fetchHealth();
      setHealth(data);
      return data;
    } catch {
      setHealth(null);
      return null;
    }
  }, []);

  const refreshHistory = useCallback(async (cloudFlag = false) => {
    if (cloudFlag) {
      const localItems = loadCloudHistory();
      setHistory(localItems);
      setActiveImage((prev) => prev || localItems[0] || null);
      return;
    }
    try {
      const items = await fetchHistory();
      setHistory(items);
      setActiveImage((prev) => prev || items[0] || null);
    } catch {
      // backend might be starting up
    }
  }, []);

  useEffect(() => {
    (async () => {
      const [cfgRes, healthRes] = await Promise.allSettled([fetchConfig(), refreshHealth()]);
      const h = healthRes.status === 'fulfilled' ? healthRes.value : null;
      const cloud = h?.runtime_mode === 'cloud';

      if (cfgRes.status === 'fulfilled' && cfgRes.value) {
        const cfg = cfgRes.value;
        setConfig(cfg);
        const preferred =
          cfg.models.find((m) => m.id === (cloud ? cfg.default_model_id : 'sd-turbo')) ||
          cfg.models.find((m) => m.id === cfg.default_model_id) ||
          cfg.models[0];
        if (preferred) {
          setModelId(preferred.id);
          setSteps(preferred.default_steps);
          setGuidanceScale(preferred.default_cfg);
          setWidth(preferred.default_width || 512);
          setHeight(preferred.default_height || 512);
          if (preferred.recommended_scheduler) setScheduler(preferred.recommended_scheduler);
        }
      } else if (cfgRes.status === 'rejected') {
        setErrorMsg(`Cannot reach backend API: ${cfgRes.reason?.message || 'offline'}`);
      }

      await refreshHistory(cloud);
    })();
  }, [refreshHealth, refreshHistory]);

  // Poll health in local mode so live GPU VRAM telemetry stays fresh
  useEffect(() => {
    if (isCloudMode) return undefined;
    const id = setInterval(refreshHealth, 5000);
    return () => clearInterval(id);
  }, [isCloudMode, refreshHealth]);

  useEffect(() => {
    return () => {
      if (sseCleanupRef.current) sseCleanupRef.current();
      if (cloudTimerRef.current) clearInterval(cloudTimerRef.current);
    };
  }, []);

  const currentModel = config.models.find((m) => m.id === modelId);

  const handleModelChange = (nextModelId) => {
    setModelId(nextModelId);
    const meta = config.models.find((m) => m.id === nextModelId);
    if (meta) {
      setSteps(meta.default_steps);
      setGuidanceScale(meta.default_cfg);
      if (meta.default_width && meta.default_height) {
        setWidth(meta.default_width);
        setHeight(meta.default_height);
      }
      if (meta.recommended_scheduler) {
        setScheduler(meta.recommended_scheduler);
      }
    }
  };

  const handleSaveToken = (e) => {
    e?.preventDefault();
    setStoredHfToken(tokenInput);
    setHfToken(tokenInput.trim());
    setShowTokenPanel(false);
    setErrorMsg('');
  };

  const handleSelectSourceFile = (file) => {
    if (sourcePreviewUrl && sourcePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(sourcePreviewUrl);
    }
    setSourceFile(file);
    setSourcePreviewUrl(URL.createObjectURL(file));
  };

  const handleClearSourceFile = () => {
    if (sourcePreviewUrl && sourcePreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(sourcePreviewUrl);
    }
    setSourceFile(null);
    setSourcePreviewUrl('');
  };

  const handleEnhancePrompt = async () => {
    if (!prompt.trim()) return;
    setEnhancing(true);
    setErrorMsg('');
    try {
      const res = await enhancePrompt(prompt, styleId);
      setPrompt(res.enhanced_prompt);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setEnhancing(false);
    }
  };

  const handlePreloadModel = async (idToLoad) => {
    setPreloading(true);
    setErrorMsg('');
    try {
      await preloadModel(idToLoad);
      await refreshHealth();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setPreloading(false);
    }
  };

  const handleUnloadModel = async () => {
    setUnloading(true);
    try {
      await unloadModel();
      await refreshHealth();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUnloading(false);
    }
  };

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (!prompt.trim()) {
      setErrorMsg('Please enter a prompt describing the image to generate.');
      return;
    }
    if (mode === 'img2img' && !sourceFile) {
      setErrorMsg('Please upload a source image (or send an existing render to Img2Img).');
      return;
    }
    if (isCloudMode && !hasCloudToken) {
      setShowTokenPanel(true);
      setErrorMsg(
        'Enter your free Hugging Face Access Token (hf_...) below to run Cloud GPU image generation.'
      );
      return;
    }

    setErrorMsg('');
    setIsGenerating(true);
    const jobId = createJobId();
    setActiveJobId(jobId);
    const startedAt = Date.now();

    setProgress({
      job_id: jobId,
      status: 'queued',
      stage: isCloudMode
        ? `Running ${currentModel?.name || modelId} on Hugging Face Cloud GPUs...`
        : 'Submitting job to Stable Diffusion engine...',
      step: 0,
      total_steps: steps,
      image_index: 1,
      num_images: numImages,
      percent: 6,
      elapsed_sec: 0,
    });

    if (sseCleanupRef.current) sseCleanupRef.current();
    if (cloudTimerRef.current) clearInterval(cloudTimerRef.current);

    if (isCloudMode) {
      cloudTimerRef.current = setInterval(() => {
        const elapsed = Number(((Date.now() - startedAt) / 1000).toFixed(1));
        setProgress((prev) => ({
          ...prev,
          status: 'generating',
          elapsed_sec: elapsed,
          percent: Math.min(92, Math.round(10 + (1 - Math.exp(-elapsed / 12)) * 84)),
        }));
      }, 400);
    } else {
      sseCleanupRef.current = subscribeProgress(jobId, (update) => {
        setProgress(update);
      });
    }

    try {
      let response;
      if (mode === 'txt2img') {
        response = await generateTxt2Img({
          job_id: jobId,
          prompt: prompt.trim(),
          negative_prompt: negativePrompt.trim(),
          model_id: modelId,
          style_id: styleId,
          scheduler,
          width,
          height,
          steps,
          guidance_scale: guidanceScale,
          seed: seed.trim() === '' ? null : parseInt(seed, 10),
          num_images: numImages,
        });
      } else if (isCloudMode) {
        const imageBase64 = await fileToDataUrl(sourceFile);
        response = await generateImg2ImgCloud({
          job_id: jobId,
          image_base64: imageBase64,
          prompt: prompt.trim(),
          negative_prompt: negativePrompt.trim(),
          model_id: modelId,
          style_id: styleId,
          scheduler,
          width,
          height,
          steps,
          guidance_scale: guidanceScale,
          strength,
          seed: seed.trim() === '' ? null : parseInt(seed, 10),
        });
      } else {
        const fd = new FormData();
        fd.append('job_id', jobId);
        fd.append('image', sourceFile);
        fd.append('prompt', prompt.trim());
        fd.append('negative_prompt', negativePrompt.trim());
        fd.append('model_id', modelId);
        fd.append('style_id', styleId);
        fd.append('scheduler', scheduler);
        fd.append('width', String(width));
        fd.append('height', String(height));
        fd.append('steps', String(steps));
        fd.append('guidance_scale', String(guidanceScale));
        fd.append('strength', String(strength));
        fd.append('num_images', String(numImages));
        if (seed.trim() !== '') fd.append('seed', seed.trim());
        response = await generateImg2Img(fd);
      }

      const generated = response.images || [];
      if (generated.length > 0) {
        setBatchImages(generated);
        setActiveImage(generated[0]);
        if (isCloudMode) {
          setHistory((prev) => saveCloudHistory([...generated, ...prev]));
        }
      }
      if (!isCloudMode) {
        await Promise.all([refreshHistory(false), refreshHealth()]);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsGenerating(false);
      setActiveJobId(null);
      if (sseCleanupRef.current) {
        sseCleanupRef.current();
        sseCleanupRef.current = null;
      }
      if (cloudTimerRef.current) {
        clearInterval(cloudTimerRef.current);
        cloudTimerRef.current = null;
      }
    }
  };

  const handleCancel = async () => {
    if (!activeJobId || isCloudMode) return;
    try {
      await cancelJob(activeJobId);
    } catch {
      // ignore
    }
  };

  const handleToggleFavorite = async (record) => {
    if (isCloudMode) {
      const updated = { ...record, favorite: !record.favorite };
      setHistory((prev) => saveCloudHistory(prev.map((i) => (i.id === updated.id ? updated : i))));
      setBatchImages((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      if (activeImage?.id === updated.id) setActiveImage(updated);
      if (detailRecord?.id === updated.id) setDetailRecord(updated);
      return;
    }
    try {
      const updated = await setFavorite(record.id, !record.favorite);
      setHistory((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setBatchImages((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      if (activeImage?.id === updated.id) setActiveImage(updated);
      if (detailRecord?.id === updated.id) setDetailRecord(updated);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDelete = async (recordId) => {
    if (isCloudMode) {
      setHistory((prev) => {
        const next = saveCloudHistory(prev.filter((item) => item.id !== recordId));
        if (activeImage?.id === recordId) setActiveImage(next[0] || null);
        return next;
      });
      setBatchImages((prev) => prev.filter((item) => item.id !== recordId));
      return;
    }
    try {
      await deleteHistoryRecord(recordId);
      setHistory((prev) => {
        const next = prev.filter((item) => item.id !== recordId);
        if (activeImage?.id === recordId) {
          setActiveImage(next[0] || null);
        }
        return next;
      });
      setBatchImages((prev) => prev.filter((item) => item.id !== recordId));
      await refreshHealth();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleReuseParams = (record) => {
    setPrompt(record.prompt);
    setNegativePrompt(record.negative_prompt || '');
    setStyleId(record.style_id || 'none');
    if (config.models.some((m) => m.id === record.model_id)) {
      setModelId(record.model_id);
    }
    setScheduler(record.scheduler || 'dpmpp_2m_karras');
    setWidth(record.width || 512);
    setHeight(record.height || 512);
    setSteps(record.steps || 25);
    setGuidanceScale(record.guidance_scale ?? 7.5);
    setSeed(String(record.seed ?? ''));
    if (record.strength != null) setStrength(record.strength);
    setActiveTab('studio');
  };

  const handleSendToImg2Img = async (record) => {
    try {
      const res = await fetch(record.image_url);
      const blob = await res.blob();
      const file = new File([blob], `${record.id}.png`, { type: 'image/png' });
      handleSelectSourceFile(file);
      setMode('img2img');
      setActiveTab('studio');
    } catch (err) {
      setErrorMsg(`Could not load image into Img2Img: ${err.message}`);
    }
  };

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        health={health}
        historyCount={history.length}
        onUnloadModel={handleUnloadModel}
        unloading={unloading}
        isCloudMode={isCloudMode}
        hasCloudToken={hasCloudToken}
        onToggleTokenPanel={() => setShowTokenPanel((v) => !v)}
      />

      <main className="main-content">
        {isCloudMode && (showTokenPanel || !hasCloudToken) && (
          <form
            onSubmit={handleSaveToken}
            className="panel-card"
            style={{
              marginBottom: 18,
              borderColor: hasCloudToken ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.45)',
              background: 'rgba(17, 21, 34, 0.96)',
            }}
          >
            <div className="section-header" style={{ marginBottom: 8 }}>
              <span className="section-title">
                <KeyRound size={14} /> Hugging Face Cloud Inference Token
              </span>
              <a
                href="https://huggingface.co/settings/tokens"
                target="_blank"
                rel="noreferrer"
                className="chip"
                style={{ textDecoration: 'none' }}
              >
                Get free token <ExternalLink size={11} />
              </a>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
              {health?.has_server_hf_token
                ? 'A server-side HF_TOKEN is active on Vercel. You can optionally override it with your own token below (stored locally in your browser).'
                : 'Paste a free Hugging Face Access Token (with "Make calls to Inference Providers" enabled) to generate images on Cloud GPUs. Your token stays in your browser localStorage, or you can set HF_TOKEN in Vercel Project Settings.'}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="password"
                className="text-input mono"
                style={{ flex: '1 1 280px' }}
                placeholder="hf_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Save Token
              </button>
              {hfToken && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setTokenInput('');
                    setStoredHfToken('');
                    setHfToken('');
                  }}
                >
                  Clear
                </button>
              )}
              {hasCloudToken && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowTokenPanel(false)}
                >
                  Close
                </button>
              )}
            </div>
          </form>
        )}

        {health && !isCloudMode && (!health.torch_installed || !health.diffusers_installed) && (
          <div className="alert-banner warn">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertTriangle size={18} />
              <span>
                <strong>PyTorch / Diffusers not detected in the active backend environment.</strong>{' '}
                Install CUDA PyTorch and backend requirements (see <code>README.md</code>) to enable
                local RTX 3050 image generation.
              </span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="alert-banner error">
            <span>{errorMsg}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setErrorMsg('')}
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'studio' && (
          <form className="studio-grid" onSubmit={handleGenerate}>
            <aside className="control-rail">
              {/* Mode Switch */}
              <div className="mode-switch">
                <button
                  type="button"
                  className={`mode-btn ${mode === 'txt2img' ? 'active' : ''}`}
                  onClick={() => setMode('txt2img')}
                >
                  <Wand2 size={15} /> Text-to-Image
                </button>
                <button
                  type="button"
                  className={`mode-btn ${mode === 'img2img' ? 'active' : ''}`}
                  onClick={() => setMode('img2img')}
                >
                  <ImageIcon size={15} /> Image-to-Image
                </button>
              </div>

              {mode === 'img2img' && (
                <Img2ImgUploader
                  sourceFile={sourceFile}
                  sourcePreviewUrl={sourcePreviewUrl}
                  onSelectFile={handleSelectSourceFile}
                  onClearFile={handleClearSourceFile}
                  strength={strength}
                  onStrengthChange={setStrength}
                />
              )}

              <PromptPanel
                prompt={prompt}
                onPromptChange={setPrompt}
                negativePrompt={negativePrompt}
                onNegativePromptChange={setNegativePrompt}
                styleId={styleId}
                onStyleChange={setStyleId}
                stylePresets={config.style_presets}
                negativeTemplates={config.negative_templates}
                samplePrompts={config.sample_prompts}
                supportsNegative={currentModel?.supports_negative_prompt ?? true}
                onEnhancePrompt={handleEnhancePrompt}
                enhancing={enhancing}
              />

              <ParametersPanel
                models={config.models}
                schedulers={config.schedulers}
                aspectRatios={config.aspect_ratios}
                modelId={modelId}
                onModelChange={handleModelChange}
                scheduler={scheduler}
                onSchedulerChange={setScheduler}
                width={width}
                height={height}
                onAspectChange={(w, h) => {
                  setWidth(w);
                  setHeight(h);
                }}
                steps={steps}
                onStepsChange={setSteps}
                guidanceScale={guidanceScale}
                onGuidanceChange={setGuidanceScale}
                numImages={numImages}
                onNumImagesChange={setNumImages}
                seed={seed}
                onSeedChange={setSeed}
                loadedModelId={health?.loaded_model_id}
                onPreloadModel={handlePreloadModel}
                preloading={preloading}
                isBusy={isGenerating}
                isCloudMode={isCloudMode}
              />

              <button
                type="submit"
                className="btn btn-primary btn-generate"
                disabled={isGenerating}
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={17} className="spin" /> Generating...
                  </>
                ) : (
                  <>
                    <Sparkles size={17} />
                    {mode === 'txt2img' ? 'Generate Image' : 'Transform Image (Img2Img)'}
                  </>
                )}
              </button>
            </aside>

            <CanvasStage
              activeImage={activeImage}
              batchImages={batchImages}
              onSelectActiveImage={setActiveImage}
              recentHistory={history}
              isGenerating={isGenerating}
              progress={progress}
              onCancel={handleCancel}
              onToggleFavorite={handleToggleFavorite}
              onReuseParams={handleReuseParams}
              onSendToImg2Img={handleSendToImg2Img}
              onOpenDetail={setDetailRecord}
            />
          </form>
        )}

        {activeTab === 'gallery' && (
          <GalleryView
            history={history}
            models={config.models}
            onOpenDetail={setDetailRecord}
            onToggleFavorite={handleToggleFavorite}
            onDelete={handleDelete}
            onReuseParams={handleReuseParams}
          />
        )}

        {activeTab === 'architecture' && <ArchitectureView health={health} />}
      </main>

      <ImageDetailModal
        record={detailRecord}
        onClose={() => setDetailRecord(null)}
        onToggleFavorite={handleToggleFavorite}
        onReuseParams={handleReuseParams}
        onSendToImg2Img={handleSendToImg2Img}
        onDelete={handleDelete}
      />
    </div>
  );
}
