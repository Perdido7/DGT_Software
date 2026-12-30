import { PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react';
import { lazy, Suspense, useMemo, useState } from 'react';

import { useUi } from '@/app/bundle';
import { Button } from '@/components/atoms/button';
import { Section } from '@/components/atoms/section';
import { IsoBoard } from '@/components/molecules/iso-board';
import { useEngineClock } from '@/hooks/use-engine-clock';
import { supports3D, useHydrated, useIdle, useMedia, useReducedMotion, useVisible } from '@/hooks/use-media';
import { analytics } from '@/lib/analytics';
import { Ecosystem, ecosystemBoard, type EcosystemNode } from '@/lib/sim/ecosystem';
import { cn } from '@/lib/utils';

const EcosystemScene = lazy(() => import('./ecosystem-scene'));

export function SystemModel() {
  const t = useUi().model;
  const [ref, visible] = useVisible<HTMLDivElement>();
  const [paused, setPaused] = useState(false);
  const model = useMemo(() => new Ecosystem(), []);
  const idle = useIdle();
  const running = visible && idle && !paused;
  const { refresh } = useEngineClock(model.engine, running);

  const nodes = useMemo(() => ecosystemBoard.nodes.map((n) => ({ ...n, label: t.nodes[n.id as EcosystemNode] })), [t]);
  const status = model.status();
  const template = t.status[status];
  const message = typeof template === 'function' ? template({ count: model.queue }) : template;
  const anyDown = nodes.some((n) => model.isDown(n.id as EcosystemNode));
  const toggle = (id: string) => {
    model.toggle(id as EcosystemNode);
    analytics.once('graph_interaction');
    refresh();
  };
  const actionLabel = (id: string) => {
    const node = id as EcosystemNode;
    return (model.isDown(node) ? t.bring : t.take)({ name: t.nodes[node] });
  };
  const use3d = use3dScene(idle);
  const [sceneReady, setSceneReady] = useState(false);
  const show3d = use3d && sceneReady;
  const coarse = useMedia('(pointer: coarse)');

  return (
    <Section id="model" title={t.title} intro={t.intro} className="pt-0 sm:pt-0">
      <div ref={ref} className="overflow-hidden rounded-xl bg-plane">
        <div className="relative grid place-items-center py-6 sm:px-2 lg:h-[36rem]">
          <IsoBoard
            className={cn('mx-auto max-w-[54rem] transition-[opacity,visibility] duration-700', show3d && 'invisible opacity-0')}
            title={t.boardLabel}
            nodes={nodes}
            edges={ecosystemBoard.edges}
            states={model.nodes}
            {...(visible && idle && !show3d && { engine: model.engine })}
            onSelect={toggle}
            isSelectable={(id) => id !== 'clients'}
            actionLabel={(n) => actionLabel(n.id)}
          />
          {use3d && (
            <Suspense fallback={null}>
              <EcosystemScene model={model} labels={t.nodes} running={running} onToggle={toggle} onReady={() => setSceneReady(true)} actionLabel={actionLabel} title={t.boardLabel} />
            </Suspense>
          )}
        </div>
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-5 py-3">
          <p aria-live="polite" className={cn('max-w-2xl text-sm', anyDown ? 'text-foreground' : 'text-muted-foreground')}>
            {status === 'ok' && !anyDown ? (coarse ? t.hintTouch : t.hint) : message}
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
                {t.restore}
              </Button>
            )}
            <Button variant="ghost" size="icon-lg" onClick={() => setPaused(!paused)} aria-label={paused ? t.play : t.pause}>
              {paused ? <PlayIcon /> : <PauseIcon />}
            </Button>
          </div>
        </div>
      </div>
    </Section>
  );
}

/** 3D is an enhancement: wide screens with WebGL and without a reduced-motion preference, once the page is idle. */
function use3dScene(idle: boolean) {
  const hydrated = useHydrated();
  const wide = useMedia('(min-width: 64rem)');
  const reduced = useReducedMotion();
  const eligible = hydrated && wide && !reduced && idle;
  return useMemo(() => eligible && supports3D(), [eligible]);
}
