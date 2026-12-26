import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { api, loadI18n } from './lib/api';
import { Header } from './components/Header';
import { BrandMark } from './components/Icons';
import { OrbitStage } from './components/OrbitStage';
import { StepIdea } from './components/StepIdea';
import { StepSearch } from './components/StepSearch';
import { StepPicks } from './components/StepPicks';
import { StepQuestions } from './components/StepQuestions';
import { StepBrief } from './components/StepBrief';
import { StepBuild } from './components/StepBuild';
import { StepSites } from './components/StepSites';
import { ActivityTab } from './components/ActivityTab';
import { WebsitesTab } from './components/WebsitesTab';
import { ClientsTab } from './components/ClientsTab';
import { ConnectionsTab } from './components/ConnectionsTab';
import { StoryView } from './components/StoryView';
import {
  EmailModal,
  FindMoreModal,
  HelpModal,
  LightboxModal,
  OwnPhotosModal,
  QuestionRefModal,
  RebuildModal,
  SettingsModal,
  SuggestionsModal,
  TrashModal,
  WatchSplitModal,
} from './components/Modals';
import { VenariChat } from './components/VenariChat';
import type {
  ClientMissionState,
  ClientRecord,
  ConnectionItem,
  DesignQuestion,
  Find,
  Run,
  SavedDesignItem,
  SettingsState,
  StoryData,
  TabId,
  WebsiteBuild,
} from './types';

export default function App() {
  const [tab, setTab] = useState<TabId>('design');
  const [runs, setRuns] = useState<Run[]>([]);
  const [websites, setWebsites] = useState<WebsiteBuild[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesignItem[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [mission, setMission] = useState<ClientMissionState>({
    status: 'idle',
    businessType: '',
    country: 'United Kingdom',
    city: '',
    pages: 1,
    agents: [],
  });
  const [connections, setConnections] = useState<ConnectionItem[]>([]);
  const [settings, setSettings] = useState<SettingsState>({
    theme: 'dark',
    palette: 'original',
    uiLang: 'en',
    model: 'gemini-helium',
    provider: 'Gemini',
  });
  const [trashCount, setTrashCount] = useState(0);

  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [viewStage, setViewStage] = useState<number>(1);
  const [renaming, setRenaming] = useState(false);
  const [renameVal, setRenameVal] = useState('');

  // Modals & overlays
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [findMoreOpen, setFindMoreOpen] = useState(false);
  const [lightboxFind, setLightboxFind] = useState<Find | null>(null);
  const [questionRef, setQuestionRef] = useState<DesignQuestion | null>(null);
  const [watchBuild, setWatchBuild] = useState<WebsiteBuild | null>(null);
  const [rebuildTarget, setRebuildTarget] = useState<WebsiteBuild | null>(null);
  const [suggestionsTarget, setSuggestionsTarget] = useState<WebsiteBuild | null>(null);
  const [ownPhotosTarget, setOwnPhotosTarget] = useState<WebsiteBuild | null>(null);
  const [emailTarget, setEmailTarget] = useState<WebsiteBuild | null>(null);
  const [storyData, setStoryData] = useState<StoryData | null>(null);

  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);

  const notify = useCallback((msg: string, error = false) => {
    setToast({ msg, error });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply theme & palette attributes on <html>
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-theme', settings.theme);
    html.setAttribute('data-palette', settings.palette);
    html.setAttribute('data-layout', 'orbit');
  }, [settings.theme, settings.palette]);

  const refreshAll = useCallback(async () => {
    try {
      const data = await api.bootstrap();
      setRuns(data.runs);
      setWebsites(data.websites);
      setSavedDesigns(data.savedDesigns);
      setClients(data.clients);
      setMission(data.mission);
      setConnections(data.connections);
      setSettings(data.settings);
      setTrashCount(data.trashCount);
    } catch {
      // silent retry on next poll
    }
  }, []);

  useEffect(() => {
    loadI18n().catch(() => {});
    refreshAll();
  }, [refreshAll]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setTab('design');
        setActiveRunId(null);
        setViewStage(1);
        setStoryData(null);
      } else if (e.key === 'Escape') {
        setSettingsOpen(false);
        setHelpOpen(false);
        setFindMoreOpen(false);
        setLightboxFind(null);
        setQuestionRef(null);
        setRebuildTarget(null);
        setSuggestionsTarget(null);
        setOwnPhotosTarget(null);
        setEmailTarget(null);
        setTrashOpen(false);
        setWatchBuild(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const activeRun = useMemo(() => runs.find((r) => r.id === activeRunId) || null, [runs, activeRunId]);

  // Active background polling whenever something is working
  const anyWorking = useMemo(() => {
    return (
      runs.some((r) => r.status === 'searching' || r.questionStatus === 'thinking' || r.briefStatus === 'writing') ||
      websites.some((w) => w.status === 'building') ||
      mission.status === 'running'
    );
  }, [runs, websites, mission.status]);

  const activeWorkCount = useMemo(() => {
    return (
      runs.filter((r) => r.status === 'searching' || r.questionStatus === 'thinking' || r.briefStatus === 'writing').length +
      websites.filter((w) => w.status === 'building').length
    );
  }, [runs, websites]);

  useEffect(() => {
    if (!anyWorking) return;
    const timer = setInterval(async () => {
      try {
        const [rRes, wRes, cRes] = await Promise.all([api.listRuns(), api.listWebsites(), api.clients()]);
        setRuns(rRes.runs);
        setWebsites(wRes.websites);
        setSavedDesigns(wRes.savedDesigns);
        setClients(cRes.clients);
        setMission(cRes.mission);

        if (activeRunId) {
          const updated = rRes.runs.find((x) => x.id === activeRunId);
          if (updated && updated.stage > viewStage && updated.status === 'ready' && viewStage === 2) {
            setViewStage(3);
          }
        }
      } catch {
        // ignore transient poll errors
      }
    }, 1800);
    return () => clearInterval(timer);
  }, [anyWorking, activeRunId, viewStage]);

  const updateRunLocal = (updated: Run) => {
    setRuns((prev) => {
      const idx = prev.findIndex((r) => r.id === updated.id);
      if (idx < 0) return [updated, ...prev];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
  };

  const updateBuildLocal = (updated: WebsiteBuild) => {
    setWebsites((prev) => {
      const idx = prev.findIndex((w) => w.id === updated.id);
      if (idx < 0) return [updated, ...prev];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
  };

  const openRun = (r: Run) => {
    setStoryData(null);
    setTab('design');
    setActiveRunId(r.id);
    setViewStage(Math.max(1, Math.min(7, r.stage || 2)));
  };

  const handleSettingsChange = async (patch: Partial<SettingsState>) => {
    setSettings((s) => ({ ...s, ...patch }));
    try {
      const saved = await api.saveSettings(patch);
      setSettings(saved);
    } catch {
      // keep optimistic state
    }
  };

  const handleToggleLove = async (findId: string) => {
    if (!activeRun) return;
    const isLoved = activeRun.loved.includes(findId);
    if (!isLoved && activeRun.loved.length >= 5) {
      notify('You can love up to 5 designs', true);
      return;
    }
    const nextLoved = isLoved ? activeRun.loved.filter((id) => id !== findId) : [...activeRun.loved, findId];
    const res = await api.updateRun(activeRun.id, { loved: nextLoved });
    updateRunLocal(res.run);
  };

  const handleBuildAction = async (
    targetBuild: WebsiteBuild,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    try {
      const res = await api.startBuild(targetBuild.runId, { ...payload, parentBuildId: targetBuild.id });
      if (res.build) updateBuildLocal(res.build);
      if (res.run) updateRunLocal(res.run);
      notify(successMsg);
      if (tab === 'design') setViewStage(7);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Build failed', true);
    }
  };

  const cardActions = {
    onWatch: (b: WebsiteBuild) => setWatchBuild(b),
    onStop: async (b: WebsiteBuild) => {
      const r = await api.stopWebsite(b.id);
      updateBuildLocal(r.build);
      notify('Build stopped');
    },
    onResume: async (b: WebsiteBuild) => {
      try {
        const r = await api.resumeWebsite(b.id);
        updateBuildLocal(r.build);
        notify('Resuming build from last saved step');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not resume build', true);
      }
    },
    onRebuild: (b: WebsiteBuild) => setRebuildTarget(b),
    onPublish: async (b: WebsiteBuild) => {
      try {
        const res = await api.publishWebsite(b.id);
        if (res.build) updateBuildLocal(res.build);
        if (res.mode === 'cloudflare' && res.cloudflareUrl) {
          await navigator.clipboard.writeText(res.cloudflareUrl).catch(() => {});
          notify('Published to Cloudflare Pages & link copied!');
        } else if (res.mode === 'netlify' && res.netlifyUrl) {
          await navigator.clipboard.writeText(res.netlifyUrl).catch(() => {});
          notify('Published to Netlify & link copied!');
        } else {
          const localFull = `${window.location.origin}${b.previewUrl}`;
          await navigator.clipboard.writeText(localFull).catch(() => {});
          notify(res.message || 'Local preview link copied');
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Publish failed', true);
      }
    },
    onUnlink: async (b: WebsiteBuild) => {
      const res = await api.unlinkWebsite(b.id);
      updateBuildLocal(res.build);
      notify('Published preview unlinked');
    },
    onEmail: (b: WebsiteBuild) => setEmailTarget(b),
    onSuggestions: (b: WebsiteBuild) => setSuggestionsTarget(b),
    onStory: async (b: WebsiteBuild) => {
      try {
        const res = await api.getStory(b.id);
        setStoryData(res.story);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not load story', true);
      }
    },
    onOwnPhotos: (b: WebsiteBuild) => setOwnPhotosTarget(b),
    onToggleSave: async (b: WebsiteBuild) => {
      const res = await api.toggleSaveDesign(b.id);
      setSavedDesigns(res.savedDesigns);
      updateBuildLocal({ ...b, saved: res.saved });
      notify(res.saved ? 'Saved to designs' : 'Removed from saved designs');
    },
    onDelete: async (b: WebsiteBuild) => {
      await api.deleteWebsite(b.id);
      setWebsites((prev) => prev.filter((w) => w.id !== b.id));
      setTrashCount((c) => c + 1);
      notify('Moved to Recently deleted');
    },
    onNotify: notify,
  };

  const mobbinConnected = connections.some((c) => c.id === 'mobbin' && c.status === 'connected');
  const maxReached = activeRun ? Math.max(activeRun.stage, activeRun.builds.length ? 7 : 6) : 1;

  const busyLabel = activeRun
    ? activeRun.status === 'searching'
      ? 'Scouts scanning...'
      : activeRun.questionStatus === 'thinking'
        ? 'Writing questions...'
        : activeRun.briefStatus === 'writing'
          ? 'Writing brief...'
          : websites.some((w) => w.runId === activeRun.id && w.status === 'building')
            ? 'Building website...'
            : undefined
    : undefined;

  return (
    <div id="app" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)', color: 'var(--text)' }}>
      <Header
        activeTab={tab}
        onSelectTab={(nextTab) => {
          setStoryData(null);
          setTab(nextTab);
        }}
        activeWorkCount={activeWorkCount}
        theme={settings.theme}
        onToggleTheme={() => handleSettingsChange({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenChat={() => setChatOpen((v) => !v)}
        uiLang={settings.uiLang}
      />

      <main style={{ flex: 1 }}>
        {storyData ? (
          <StoryView
            story={storyData}
            onBack={() => setStoryData(null)}
            onNotify={notify}
            onUpdateStory={(next) => {
              setStoryData(next);
              updateBuildLocal(next.build);
            }}
          />
        ) : tab === 'design' ? (
          <div className="workspace-layout with-journey" style={{ maxWidth: 1380, margin: '0 auto', padding: '24px 20px 90px', display: 'grid', gridTemplateColumns: 'minmax(290px, 420px) minmax(0, 1fr)', gap: 28, alignItems: 'start' }}>
            <OrbitStage
              run={activeRun}
              stage={viewStage}
              maxReached={maxReached}
              onSelectStage={(s) => {
                setViewStage(s);
                if (activeRun && s === 4 && activeRun.questionStatus === 'idle' && activeRun.loved.length > 0) {
                  // let user click start or skip on step 4
                }
              }}
              onToggleLove={handleToggleLove}
              onReorderLoved={async (orderedIds) => {
                if (!activeRun) return;
                updateRunLocal({ ...activeRun, loved: orderedIds });
                const res = await api.updateRun(activeRun.id, { loved: orderedIds });
                updateRunLocal(res.run);
                notify('Updated pick priority');
              }}
              onGoToQuestions={() => {
                setViewStage(4);
                if (activeRun && activeRun.questionStatus === 'idle') {
                  api.startQuestions(activeRun.id, 1).then((r) => updateRunLocal(r.run)).catch(() => {});
                }
              }}
              onGoToBrief={() => {
                setViewStage(5);
                if (activeRun && activeRun.briefStatus === 'idle') {
                  api.startBrief(activeRun.id).then((r) => updateRunLocal(r.run)).catch(() => {});
                }
              }}
              onGoToBuild={() => setViewStage(6)}
              busyLabel={busyLabel}
              uiLang={settings.uiLang}
            />

            <div className="orbit-work-column" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Compact project bar */}
              <div
                className="project-bar"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 16px',
                  borderRadius: 14,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  {activeRun ? (
                    renaming ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const r = await api.updateRun(activeRun.id, { name: renameVal });
                          updateRunLocal(r.run);
                          setRenaming(false);
                        }}
                      >
                        <input
                          autoFocus
                          value={renameVal}
                          onChange={(e) => setRenameVal(e.target.value)}
                          onBlur={() => setRenaming(false)}
                          style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid var(--accent)', background: 'var(--raised)', color: 'var(--text)', fontSize: 13.5 }}
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRenameVal(activeRun.name);
                          setRenaming(true);
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: 'none', border: 'none', color: 'var(--text)', fontSize: 14, fontWeight: 600, cursor: 'pointer', padding: 0, minWidth: 0 }}
                        title="Click to rename"
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeRun.name}</span>
                        <Pencil size={12} color="var(--muted)" />
                      </button>
                    )
                  ) : (
                    <span style={{ fontSize: 13.5, fontWeight: 550, color: 'var(--muted)' }}>New design search</span>
                  )}
                </div>

                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: 12, padding: '6px 12px', flexShrink: 0 }}
                  onClick={() => {
                    setActiveRunId(null);
                    setViewStage(1);
                  }}
                >
                  <Plus size={14} /> New search
                  <kbd style={{ fontFamily: 'Geist Mono, monospace', fontSize: 10, opacity: 0.65, marginLeft: 4 }}>⌘K</kbd>
                </button>
              </div>

              {/* Active step panel */}
              <div
                style={{
                  borderRadius: 20,
                  border: '1px solid var(--line)',
                  background: 'var(--surface)',
                  padding: 'clamp(18px, 3vw, 28px)',
                  boxShadow: 'var(--shadow)',
                }}
              >
                {(viewStage === 1 || !activeRun) && (
                  <StepIdea
                    recentRuns={runs}
                    onOpenRun={openRun}
                    onStartRun={async (payload) => {
                      try {
                        const res = await api.createRun(payload);
                        updateRunLocal(res.run);
                        setActiveRunId(res.run.id);
                        setViewStage(res.run.stage);
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Could not start search', true);
                      }
                    }}
                    onUploadShot={async (dataUrl, name) => (await api.uploadInspiration(dataUrl, name)).url}
                    mobbinConnected={mobbinConnected}
                    onNotify={notify}
                    uiLang={settings.uiLang}
                  />
                )}

                {activeRun && viewStage === 2 && (
                  <StepSearch
                    run={activeRun}
                    onStop={async () => {
                      const r = await api.stopRun(activeRun.id);
                      updateRunLocal(r.run);
                      notify('Search stopped');
                    }}
                    onRetry={async () => {
                      const r = await api.searchRun(activeRun.id);
                      updateRunLocal(r.run);
                    }}
                    onNext={() => setViewStage(3)}
                  />
                )}

                {activeRun && viewStage === 3 && (
                  <StepPicks
                    run={activeRun}
                    onToggleLove={handleToggleLove}
                    onViewFind={(f) => setLightboxFind(f)}
                    onUploadOwn={async (dataUrl, name) => {
                      const r = await api.uploadFind(activeRun.id, { dataUrl, name });
                      updateRunLocal(r.run);
                    }}
                    onOpenFindMore={() => setFindMoreOpen(true)}
                    onContinue={async () => {
                      if (activeRun.picker === 'proceed') {
                        setViewStage(6);
                      } else {
                        setViewStage(4);
                        if (activeRun.questionStatus === 'idle') {
                          const r = await api.startQuestions(activeRun.id, 1);
                          updateRunLocal(r.run);
                        }
                      }
                    }}
                    onNotify={notify}
                  />
                )}

                {activeRun && viewStage === 4 && (
                  <StepQuestions
                    run={activeRun}
                    onStartQuestions={async (round = 1) => {
                      const r = await api.startQuestions(activeRun.id, round);
                      updateRunLocal(r.run);
                    }}
                    onStop={async () => {
                      const r = await api.stopRun(activeRun.id);
                      updateRunLocal(r.run);
                    }}
                    onSkip={async () => {
                      await api.updateRun(activeRun.id, { questionStatus: 'skipped' });
                      const b = await api.startBrief(activeRun.id);
                      updateRunLocal(b.run);
                      setViewStage(5);
                    }}
                    onSaveAnswers={async (answers) => {
                      await api.updateRun(activeRun.id, { answers });
                      const b = await api.startBrief(activeRun.id);
                      updateRunLocal(b.run);
                      setViewStage(5);
                    }}
                    onOpenRef={(q) => setQuestionRef(q)}
                  />
                )}

                {activeRun && viewStage === 5 && (
                  <StepBrief
                    run={activeRun}
                    onGenerateBrief={async () => {
                      const r = await api.startBrief(activeRun.id);
                      updateRunLocal(r.run);
                    }}
                    onSaveBrief={async (text) => {
                      const r = await api.updateRun(activeRun.id, { briefText: text });
                      updateRunLocal(r.run);
                      notify('Brief saved');
                    }}
                    onChangeKind={async (kind) => {
                      await api.updateRun(activeRun.id, { type: kind });
                      const r = await api.startBrief(activeRun.id);
                      updateRunLocal(r.run);
                      notify('Rewriting brief for new kind...');
                    }}
                    onStop={async () => {
                      const r = await api.stopRun(activeRun.id);
                      updateRunLocal(r.run);
                    }}
                    onContinue={() => setViewStage(6)}
                    onNotify={notify}
                  />
                )}

                {activeRun && viewStage === 6 && (
                  <StepBuild
                    run={activeRun}
                    connections={connections}
                    onStartBuild={async (payload) => {
                      try {
                        const res = await api.startBuild(activeRun.id, payload);
                        if (res.build) updateBuildLocal(res.build);
                        if (res.run) updateRunLocal(res.run);
                        setViewStage(7);
                        notify('Building your website...');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Build failed', true);
                      }
                    }}
                    onUploadPhoto={async (dataUrl, name) => (await api.uploadInspiration(dataUrl, name)).url}
                    onNotify={notify}
                    activeModel={settings.model}
                  />
                )}

                {activeRun && viewStage === 7 && (
                  <StepSites
                    run={activeRun}
                    websites={websites}
                    onGoToBuild={() => setViewStage(6)}
                    onOpenTrash={() => setTrashOpen(true)}
                    {...cardActions}
                  />
                )}
              </div>
            </div>
          </div>
        ) : tab === 'activity' ? (
          <ActivityTab
            runs={runs}
            onOpenRun={openRun}
            onBulkDelete={async (ids) => {
              await api.bulkDeleteRuns(ids);
              setRuns((prev) => prev.filter((r) => !ids.includes(r.id)));
              setTrashCount((c) => c + ids.length);
              if (activeRunId && ids.includes(activeRunId)) setActiveRunId(null);
              notify(`Moved ${ids.length} search(es) to trash`);
            }}
            onOpenTrash={() => setTrashOpen(true)}
            trashCount={trashCount}
          />
        ) : tab === 'websites' ? (
          <WebsitesTab
            websites={websites}
            savedDesigns={savedDesigns}
            onBulkDelete={async (ids) => {
              await api.bulkDeleteWebsites(ids);
              setWebsites((prev) => prev.filter((w) => !ids.includes(w.id)));
              setTrashCount((c) => c + ids.length);
              notify(`Moved ${ids.length} website(s) to trash`);
            }}
            onOpenTrash={() => setTrashOpen(true)}
            trashCount={trashCount}
            {...cardActions}
          />
        ) : tab === 'clients' ? (
          <ClientsTab
            clients={clients}
            mission={mission}
            connections={connections}
            websites={websites}
            onStartMission={async (payload) => {
              try {
                const res = await api.startMission(payload);
                setMission(res.mission);
                setClients(res.clients);
                if (res.mission.status === 'needs_key') {
                  notify('Connect SerpAPI in Connections first', true);
                } else {
                  notify('Client finder mission started');
                }
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Mission failed', true);
              }
            }}
            onGoConnections={() => setTab('connections')}
            onDesignNew={async (client) => {
              const res = await api.designForClient(client.id);
              if (res.run) {
                updateRunLocal(res.run);
                openRun(res.run);
              }
              setClients((prev) => prev.map((c) => (c.id === res.client.id ? res.client : c)));
            }}
            onReuseDesign={async (client, buildId) => {
              const res = await api.designForClient(client.id, buildId);
              if (res.build) {
                updateBuildLocal(res.build);
                setTab('websites');
                notify(`Repurposing design for ${client.name}`);
              }
              setClients((prev) => prev.map((c) => (c.id === res.client.id ? res.client : c)));
            }}
            onUpdateClient={async (id, patch) => {
              const res = await api.updateClient(id, patch);
              setClients((prev) => prev.map((c) => (c.id === res.client.id ? res.client : c)));
              notify('Client updated');
            }}
            onOpenRun={(runId) => {
              const found = runs.find((r) => r.id === runId);
              if (found) openRun(found);
            }}
            onNotify={notify}
          />
        ) : (
          <ConnectionsTab
            connections={connections}
            onUpdate={setConnections}
            onSettingsUpdate={setSettings}
            onOpenSettings={() => setSettingsOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Floating assistant chat button */}
      <button
        type="button"
        className="lv-chat-fab"
        onClick={() => setChatOpen((v) => !v)}
        aria-label="Ask Website Builder OS"
        title="Ask Website Builder OS"
        style={{ padding: 0, background: 'transparent', border: 'none', boxShadow: '0 10px 28px rgba(0,0,0,0.34)' }}
      >
        <BrandMark size={48} />
      </button>

      <VenariChat open={chatOpen} onClose={() => setChatOpen(false)} activeRunId={activeRun?.id} activeTab={tab} />

      {/* Modals */}
      {settingsOpen && <SettingsModal settings={settings} onChange={handleSettingsChange} onClose={() => setSettingsOpen(false)} />}
      {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
      {lightboxFind && activeRun && (
        <LightboxModal finds={activeRun.finds} current={lightboxFind} onSelect={setLightboxFind} onClose={() => setLightboxFind(null)} />
      )}
      {questionRef && <QuestionRefModal question={questionRef} onClose={() => setQuestionRef(null)} />}
      {findMoreOpen && activeRun && (
        <FindMoreModal
          onSearch={async (note) => {
            const r = await api.searchRun(activeRun.id, { more: true, extraNote: note });
            updateRunLocal(r.run);
            setViewStage(2);
          }}
          onClose={() => setFindMoreOpen(false)}
        />
      )}
      {rebuildTarget && (
        <RebuildModal
          build={rebuildTarget}
          onSubmit={(mode, notes) => handleBuildAction(rebuildTarget, { mode, notes, revisionReason: mode }, 'Building revision...')}
          onClose={() => setRebuildTarget(null)}
        />
      )}
      {suggestionsTarget && (
        <SuggestionsModal
          build={suggestionsTarget}
          onRefresh={async () => {
            const res = await api.reviewWebsite(suggestionsTarget.id);
            updateBuildLocal(res.build);
            setSuggestionsTarget(res.build);
          }}
          onApply={(text) => handleBuildAction(suggestionsTarget, { mode: 'changes', notes: text, revisionReason: 'Applied suggestion' }, 'Applying suggestion...')}
          onClose={() => setSuggestionsTarget(null)}
        />
      )}
      {ownPhotosTarget && (
        <OwnPhotosModal
          build={ownPhotosTarget}
          onUpload={async (dataUrl, name) => (await api.uploadInspiration(dataUrl, name)).url}
          onRebuildWithPhotos={(photos) =>
            handleBuildAction(ownPhotosTarget, { mode: 'own-photos', photos: 'own', ownPhotos: photos }, 'Rebuilding with your photos...')
          }
          onClose={() => setOwnPhotosTarget(null)}
          onNotify={notify}
        />
      )}
      {emailTarget && (
        <EmailModal
          build={emailTarget}
          onSavedClient={(saved) => setClients((prev) => prev.map((c) => (c.id === saved.id ? saved : c)))}
          onClose={() => setEmailTarget(null)}
          onNotify={notify}
        />
      )}
      {trashOpen && <TrashModal onChanged={refreshAll} onClose={() => setTrashOpen(false)} onNotify={notify} />}
      {watchBuild && (
        <WatchSplitModal
          build={websites.find((w) => w.id === watchBuild.id) || watchBuild}
          allVersions={websites.filter(
            (w) => (w.revisionOf || w.id) === (watchBuild.revisionOf || watchBuild.id)
          )}
          onQuickEdit={async (target, mode, notes) => {
            await handleBuildAction(target, { mode, notes, revisionReason: notes.slice(0, 48) }, 'Building live revision...');
          }}
          onSelectBuild={(b) => setWatchBuild(b)}
          onClose={() => setWatchBuild(null)}
        />
      )}

      {toast && (
        <div className={`venari-toast ${toast.error ? 'error' : ''}`} role="status">
          {toast.msg}
        </div>
      )}
    </div>
  );
}
