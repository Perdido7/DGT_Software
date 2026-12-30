import { ArrowRightIcon, PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';

import { useBundle } from '@/app/bundle';
import { Button, buttonVariants } from '@/components/atoms/button';
import { CvMenu } from '@/components/molecules/cv-menu';
import { IsoBoard } from '@/components/molecules/iso-board';
import { useEngineClock } from '@/hooks/use-engine-clock';
import { supportsWebGL, useHydrated, useMedia, useReducedMotion, useVisible } from '@/hooks/use-media';
import { analytics } from '@/lib/analytics';
import { Ecosystem, ecosystemBoard, type EcosystemNode } from '@/lib/sim/ecosystem';
import { cn } from '@/lib/utils';

const EcosystemScene = lazy(() => import('./ecosystem-scene'));

export function Hero() {
  const { ui, content } = useBundle();
  const { identity, valueProposition, contact, availability } = content.profile;
  const [ref, visible] = useVisible<HTMLElement>();
  const [paused, setPaused] = useState(false);
  const model = useMemo(() => new Ecosystem(), []);
  const { refresh } = useEngineClock(model.engine, visible && !paused);

  useEffect(() => {
    if (visible) analytics.sectionView('hero');
  }, [visible]);

  const nodes = useMemo(() => ecosystemBoard.nodes.map((n) => ({ ...n, label: ui.hero.nodes[n.id as EcosystemNode] })), [ui]);
  const status = model.status();
  const template = ui.hero.status[status];
  const message = typeof template === 'function' ? template(model.queue) : template;
  const anyDown = nodes.some((n) => model.isDown(n.id as EcosystemNode));
  const toggle = (id: string) => {
    model.toggle(id as EcosystemNode);
    analytics.once('graph_interaction');
    refresh();
  };
  const actionLabel = (id: string) => {
    const node = id as EcosystemNode;
    return (model.isDown(node) ? ui.hero.bring : ui.hero.take)(ui.hero.nodes[node]);
  };
  const use3d = use3dScene();
  const [sceneReady, setSceneReady] = useState(false);
  const show3d = use3d && sceneReady;
  const coarse = useMedia('(pointer: coarse)');

  return (
    <section ref={ref} id="hero" className="relative isolate overflow-clip border-b">
      <div className="shell grid lg:min-h-[min(46rem,calc(100svh-4rem))] lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-center">
        <div className="relative z-10 pt-14 pb-6 sm:pt-20 lg:py-16">
          <h1 className="text-display">
            {identity.fullName.split(' ').map((part) => (
              <span key={part} className="block">
                {part}{' '}
              </span>
            ))}
          </h1>
          <p className="mt-6 text-xl font-semibold tracking-tight">{identity.headline}</p>
          <p className="mt-1 text-muted-foreground">{identity.positioning.join(', ')}</p>
          <p className="text-lead mt-6 max-w-md">{valueProposition}</p>
          {availability && <p className="mt-4">{availability}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            <CvMenu />
            <a href="#contact" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {ui.hero.contact}
              <ArrowRightIcon data-icon="inline-end" />
            </a>
            {contact.linkedin && (
              <a
                href={contact.linkedin}
                rel="noopener"
                className={buttonVariants({ variant: 'ghost', size: 'lg' })}
                onClick={() => analytics.track('link_click', 'linkedin')}
              >
                {ui.contact.linkedin}
              </a>
            )}
            {contact.github && (
              <a href={contact.github} rel="noopener" className={buttonVariants({ variant: 'ghost', size: 'lg' })} onClick={() => analytics.track('link_click', 'github')}>
                {ui.contact.github}
              </a>
            )}
          </div>
        </div>

        <div className="relative max-lg:-mx-3 max-lg:pb-28 lg:absolute lg:inset-y-0 lg:right-0 lg:left-[32%]">
          <div className={cn('lg:absolute lg:inset-0 lg:grid lg:place-items-center lg:pr-[3vw] lg:pb-14', show3d && 'lg:hidden')}>
            <IsoBoard
              className="mx-auto max-w-[54rem]"
              title={ui.hero.boardLabel}
              nodes={nodes}
              edges={ecosystemBoard.edges}
              states={model.nodes}
              {...(visible && !show3d && { engine: model.engine })}
              onSelect={toggle}
              isSelectable={(id) => id !== 'clients'}
              actionLabel={(n) => actionLabel(n.id)}
            />
          </div>
          {use3d && (
            <Suspense fallback={null}>
              <EcosystemScene model={model} labels={ui.hero.nodes} running={visible && !paused} onToggle={toggle} onReady={() => setSceneReady(true)} actionLabel={actionLabel} title={ui.hero.boardLabel} />
            </Suspense>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10">
        <div className="shell flex flex-wrap items-center justify-end gap-x-4 gap-y-2 pb-5">
          <p aria-live="polite" className={cn('max-w-xl text-sm lg:text-right', anyDown ? 'text-foreground' : 'text-muted-foreground')}>
            {status === 'ok' && !anyDown ? (coarse ? ui.hero.hintTouch : ui.hero.hint) : message}
          </p>
          <div className="flex gap-1.5">
            {anyDown && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  model.restore();
                  refresh();
                }}
              >
                <RotateCcwIcon data-icon="inline-start" />
                {ui.hero.restore}
              </Button>
            )}
            <Button variant="ghost" size="icon-lg" onClick={() => setPaused(!paused)} aria-label={paused ? ui.hero.play : ui.hero.pause}>
              {paused ? <PlayIcon /> : <PauseIcon />}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 3D is an enhancement: wide screens with WebGL and without a reduced-motion preference, once the page is idle. */
function use3dScene() {
  const hydrated = useHydrated();
  const wide = useMedia('(min-width: 64rem)');
  const reduced = useReducedMotion();
  const [idle, setIdle] = useState(false);
  const eligible = hydrated && wide && !reduced;

  useEffect(() => {
    if (!eligible) return;
    const start = () => setIdle(supportsWebGL() && !hasSoftwareRendering());
    if ('requestIdleCallback' in window) {
      const handle = requestIdleCallback(start, { timeout: 2500 });
      return () => cancelIdleCallback(handle);
    }
    const timer = setTimeout(start, 800);
    return () => clearTimeout(timer);
  }, [eligible]);

  return eligible && idle;
}

/** Without a GPU the scene would run at a few frames per second, so the SVG board is the better experience. */
function hasSoftwareRendering() {
  if (new URLSearchParams(window.location.search).has('force3d')) return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const renderer = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software|basic render/i.test(renderer);
}
