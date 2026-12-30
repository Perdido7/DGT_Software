import { PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react';
import { useMemo, useState } from 'react';

import { usePlayground, useUi } from '@/app/bundle';
import { Button } from '@/components/atoms/button';
import { Label } from '@/components/atoms/label';
import { Section } from '@/components/atoms/section';
import { Slider } from '@/components/atoms/slider';
import { Switch } from '@/components/atoms/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/atoms/tabs';
import { IsoBoard } from '@/components/molecules/iso-board';
import { TraceWaterfall } from '@/components/molecules/trace-waterfall';
import { useEngineClock } from '@/hooks/use-engine-clock';
import { useVisible } from '@/hooks/use-media';
import { analytics } from '@/lib/analytics';
import { Engine } from '@/lib/sim/engine';
import { scenarios } from '@/lib/sim/scenarios';
import type { Scenario } from '@/lib/sim/simulation';
import { cn } from '@/lib/utils';

export function Playground() {
  const ui = useUi();
  const playground = usePlayground();
  const [active, setActive] = useState(scenarios[0]!.id);

  return (
    <Section id="playground" title={ui.playground.title} intro={ui.playground.intro} className="border-t bg-plane/60">
      <Tabs value={active} onValueChange={(value) => setActive(value as string)}>
        <TabsList aria-label={ui.playground.scenario} className="mb-6 h-auto! max-w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          {scenarios.map((s) => (
            <TabsTrigger key={s.id} value={s.id} className="h-10 flex-none border border-border bg-background px-3.5 data-active:border-brand/70 data-active:bg-brand/12 dark:data-active:border-brand/60 dark:data-active:bg-brand/12">
              {playground[s.id]!.name}
            </TabsTrigger>
          ))}
        </TabsList>
        {scenarios.map((s) => (
          <TabsContent key={s.id} value={s.id}>
            {s.id === active && <Lab key={s.id} scenario={s} />}
          </TabsContent>
        ))}
      </Tabs>
    </Section>
  );
}

const initialValues = (scenario: Scenario) =>
  Object.fromEntries(scenario.controls.flatMap((c) => (c.type === 'button' ? [] : [[c.id, c.initial]]))) as Record<string, number | boolean>;

function Lab({ scenario }: { scenario: Scenario }) {
  const ui = useUi();
  const playground = usePlayground();
  const text = playground[scenario.id]!;
  const t = ui.playground;
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [values, setValues] = useState(() => initialValues(scenario));
  const [ref, visible] = useVisible<HTMLDivElement>();
  // `run` restarts the simulation from its initial state.
  const { engine, sim } = useMemo(() => {
    const engine = new Engine(run + 3);
    return { engine, sim: scenario.create(engine, text) };
  }, [scenario, text, run]);
  const { refresh, reduced } = useEngineClock(engine, visible && !paused);

  const nodes = useMemo(() => scenario.board.nodes.map((n) => ({ ...n, label: text.nodes[n.id]!.label })), [scenario, text]);
  const used = () => analytics.once('playground_interaction', scenario.id);
  const change = (id: string, value: number | boolean) => {
    used();
    setValues((v) => ({ ...v, [id]: value }));
    sim.set(id, value);
    refresh();
  };
  const reset = () => {
    setValues(initialValues(scenario));
    setRun((n) => n + 1);
    setPaused(false);
  };
  const node = selected ? text.nodes[selected] : undefined;
  const byType = <T extends string>(type: T) => scenario.controls.filter((c): c is Extract<typeof c, { type: T }> => c.type === type);

  return (
    <div ref={ref}>
      <div className="grid overflow-hidden rounded-xl border bg-background lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col">
          <div className="grid flex-1 place-items-center overflow-hidden px-2 pt-4 pb-2 sm:px-6">
            <IsoBoard
              className="max-w-[46rem]"
              title={t.boardLabel({ name: text.name })}
              nodes={nodes}
              edges={scenario.board.edges}
              states={sim.nodes}
              {...(!reduced && visible && { engine })}
              selected={selected}
              onSelect={(id) => setSelected(id === selected ? null : id)}
              actionLabel={(n, state) => [n.label, state?.note].filter(Boolean).join(', ')}
            />
          </div>
          <div className="flex items-start justify-between gap-4 border-t px-5 py-3.5 text-sm" aria-live="polite">
            <p className="min-h-11 max-w-xl text-muted-foreground">
              {node ? (
                <>
                  <strong className="font-semibold text-foreground">{node.label}.</strong> {node.text}
                </>
              ) : (
                t.selectHint
              )}
            </p>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="icon-lg" onClick={() => setPaused(!paused)} aria-label={paused ? t.play : t.pause}>
                {paused ? <PlayIcon /> : <PauseIcon />}
              </Button>
              <Button variant="ghost" size="icon-lg" onClick={reset} aria-label={t.reset}>
                <RotateCcwIcon />
              </Button>
            </div>
          </div>
        </div>

        <div className="border-t p-5 lg:border-t-0 lg:border-l">
          <div className="flex flex-wrap gap-2">
            {byType('button').map((c) => (
              <Button
                key={c.id}
                size="lg"
                variant={c.primary ? 'default' : 'outline'}
                onClick={() => {
                  used();
                  setPaused(false);
                  sim.press(c.id);
                  refresh();
                }}
              >
                {text.controls[c.id]}
              </Button>
            ))}
          </div>
          <div className="mt-5 space-y-5">
            {byType('slider').map((c) => (
              <div key={c.id}>
                <div className="mb-2.5 flex justify-between text-sm">
                  <span id={`${scenario.id}-${c.id}`}>{text.controls[c.id]}</span>
                  <span className="tabular text-muted-foreground">
                    {values[c.id]}
                    {c.unit.startsWith('/') || c.unit === '%' ? c.unit : ` ${c.unit}`}
                  </span>
                </div>
                <Slider
                  aria-labelledby={`${scenario.id}-${c.id}`}
                  min={c.min}
                  max={c.max}
                  step={c.step}
                  value={[Number(values[c.id])]}
                  onValueChange={(v) => change(c.id, Array.isArray(v) ? v[0]! : (v as number))}
                />
              </div>
            ))}
            {byType('switch').map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-4">
                <Label id={`${scenario.id}-${c.id}-label`} htmlFor={`${scenario.id}-${c.id}`} className="font-normal">
                  {text.controls[c.id]}
                </Label>
                <Switch id={`${scenario.id}-${c.id}`} aria-labelledby={`${scenario.id}-${c.id}-label`} checked={Boolean(values[c.id])} onCheckedChange={(v) => change(c.id, v)} />
              </div>
            ))}
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-5 border-t pt-3 text-sm">
            {sim.metrics().map(([id, value]) => (
              <div key={id} className="flex flex-col py-1.5">
                <dt className="text-muted-foreground">{text.metrics[id]}</dt>
                <dd className="tabular text-lg leading-tight font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="grid border-t lg:col-span-2 lg:grid-cols-2">
          <div className="p-5">
            <h3 className="text-base">{t.trace}</h3>
            <TraceWaterfall trace={sim.trace} nodes={text.nodes} />
          </div>
          <div className="border-t p-5 lg:border-t-0 lg:border-l">
            <h3 className="text-base">{t.log}</h3>
            <ul className="mt-3 min-h-38 space-y-1 text-sm">
              {sim.entries.map((e) => (
                <li key={e.id} className={cn('leading-relaxed', e.tone === 'bad' ? 'text-failure' : e.tone === 'good' ? 'text-foreground' : 'text-muted-foreground')}>
                  {e.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-x-12 gap-y-8 lg:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <p>{text.summary}</p>
          <p className="mt-4">
            <strong className="font-semibold">{t.when}</strong> {text.when}
          </p>
        </div>
        {(['advantages', 'disadvantages'] as const).map((key) => (
          <div key={key}>
            <h3 className="text-base">{t[key]}</h3>
            <ul className="mt-2.5 space-y-2 text-muted-foreground">
              {text[key].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
