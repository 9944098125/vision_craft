import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  Eye,
  Image,
  LayoutTemplate,
  MousePointerClick,
  Share2,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card, Modal, Tabs } from '@/components/ui';
import { BoardArt, BoardMosaic } from '@/components/ui/BoardArt';
import { PRODUCT_JOURNEY_STEPS, SAMPLE_CATEGORIES, SAMPLE_TEMPLATES } from '@/data/sampleData';
import { FADE_IN_UP, MOTION_EASE, STAGGER_CONTAINER, STAGGER_ITEM } from '@/constants/motion';

const FEATURES = [
  {
    icon: Compass,
    title: 'Guided goal discovery',
    description:
      'Gentle prompts help clarify what you want to feel, build, and experience before placing a single image.',
  },
  {
    icon: LayoutTemplate,
    title: 'Editorial templates',
    description:
      'Start from balanced, art-directed layouts for life chapters, travel, wellness, and creative projects.',
  },
  {
    icon: MousePointerClick,
    title: 'Interactive editing',
    description:
      'Arrange photos, captions, affirmation notes, and decorative elements effortlessly with undo and autosave.',
  },
  {
    icon: Image,
    title: 'Personal image library',
    description:
      'Organize uploaded photography and visual cues in one searchable studio library across all your boards.',
  },
  {
    icon: Sparkles,
    title: 'AI-assisted creativity',
    description:
      'Optional assistance turns rough goals into vivid scene descriptions — you always choose what stays.',
  },
  {
    icon: Share2,
    title: 'Clean exports & sharing',
    description:
      'Download crisp PNG, JPG, or standalone HTML boards, or share a private or public read-only link.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Discover what matters',
    description:
      'Use guided reflections or start fresh to outline the themes and goals shaping your next chapter.',
  },
  {
    step: '02',
    title: 'Collect scenes & moments',
    description:
      'Pair every goal with imagery, typography, color washes, and short reminders that evoke the right mood.',
  },
  {
    step: '03',
    title: 'Compose, export & revisit',
    description:
      'Fine-tune your board in the studio canvas, keep it private or share a link, and return whenever you need clarity.',
  },
];

function HeroBoardComposition() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: MOTION_EASE, delay: 0.08 }}
      className="relative mx-auto w-full max-w-xl"
    >
      <div className="relative rounded-[var(--radius-2xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-canvas)] sm:p-5">
        {/* Top subtle board header bar */}
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-tint-clay)] ring-1 ring-[var(--color-border-strong)]" />
            <span className="text-xs font-medium text-[var(--color-muted)]">
              2027 Year of Clarity
            </span>
          </div>
          <Badge variant="neutral" size="sm">
            Sample board
          </Badge>
        </div>

        {/* Layered visual board grid */}
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-7 flex flex-col gap-3">
            <BoardArt
              scene="studio"
              className="aspect-[4/3] rounded-[var(--radius-lg)] shadow-[var(--shadow-xs)]"
            >
              <div className="absolute bottom-2.5 left-2.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-medium text-[var(--color-ink)] backdrop-blur-xs">
                Focused creative mornings
              </div>
            </BoardArt>
            <div className="rounded-[var(--radius-lg)] bg-[var(--color-tint-clay)] p-4">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-[var(--color-accent)] uppercase">
                Intention
              </p>
              <p className="vc-font-display mt-1 text-2xl leading-snug text-[var(--color-ink)]">
                Build work that feels calm, useful, and unmistakably mine.
              </p>
            </div>
          </div>

          <div className="col-span-5 flex flex-col gap-3">
            <BoardArt
              scene="arch"
              className="aspect-[3/4] rounded-[var(--radius-lg)] shadow-[var(--shadow-xs)]"
            >
              <div className="absolute top-2.5 right-2.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-medium text-[var(--color-ink)]">
                Travel
              </div>
            </BoardArt>
            <BoardArt
              scene="botanical"
              className="flex-1 min-h-[84px] rounded-[var(--radius-lg)] shadow-[var(--shadow-xs)]"
            >
              <div className="absolute bottom-2 left-2 rounded bg-white/90 px-2 py-0.5 text-[10px] font-medium text-[var(--color-ink)]">
                Daily stillness
              </div>
            </BoardArt>
          </div>
        </div>

        {/* Bottom tonal swatch & caption bar */}
        <div className="mt-3.5 flex items-center justify-between border-t border-[var(--color-border)] pt-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-3.5 w-3.5 rounded-full bg-[var(--color-accent)]" />
            <span className="h-3.5 w-3.5 rounded-full bg-[var(--color-secondary)]" />
            <span className="h-3.5 w-3.5 rounded-full bg-[var(--color-tint-clay)] ring-1 ring-[var(--color-border)]" />
            <span className="h-3.5 w-3.5 rounded-full bg-[var(--color-tint-mist)] ring-1 ring-[var(--color-border)]" />
          </div>
          <span className="text-[11px] text-[var(--color-subtle)]">
            6 goals &middot; 14 elements
          </span>
        </div>
      </div>

      {/* Subtle floating scene tag */}
      <div className="mt-3 hidden items-center gap-2.5 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 shadow-[var(--shadow-md)] sm:absolute sm:-bottom-5 sm:-left-6 sm:mt-0 sm:inline-flex">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-secondary-soft)] text-[var(--color-secondary)]">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-semibold text-[var(--color-ink)]">Goals → Visual Scenes</p>
          <p className="text-[11px] text-[var(--color-muted)]">
            Crafted in minutes, revisited daily
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export function HomePage() {
  const [activeJourneyStep, setActiveJourneyStep] = useState('goals');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [previewTemplate, setPreviewTemplate] = useState(null);

  const currentJourney =
    PRODUCT_JOURNEY_STEPS.find((step) => step.id === activeJourneyStep) || PRODUCT_JOURNEY_STEPS[0];

  const filteredTemplates =
    selectedCategory === 'All'
      ? SAMPLE_TEMPLATES
      : SAMPLE_TEMPLATES.filter((tpl) => tpl.category === selectedCategory);

  return (
    <div className="overflow-x-clip">
      {/* B. Hero */}
      <section className="vc-hero-wash border-b border-[var(--color-border)]/70">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: MOTION_EASE }}
            className="lg:col-span-6"
          >
            <Badge variant="accent" dot>
              Creative Vision Board Studio
            </Badge>

            <h1 className="vc-font-display mt-5 text-5xl leading-[1.04] tracking-tight text-[var(--color-ink)] sm:text-6xl lg:text-[4.25rem]">
              Turn your dreams into something you can see.
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-[var(--color-muted)] sm:text-lg">
              Create beautiful, personal vision boards that bring your goals, ideas and future
              moments to life.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register">
                <Button variant="primary" size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Create your vision board
                </Button>
              </Link>
              <a href="#templates">
                <Button variant="secondary" size="lg">
                  Explore inspiration
                </Button>
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--color-muted)]">
              <Link
                to="/dashboard"
                className="vc-focus-ring rounded underline decoration-[var(--color-border-strong)] underline-offset-4 transition hover:text-[var(--color-ink)]"
              >
                Preview workspace UI &rarr;
              </Link>
              <Link
                to="/editor/year-of-clarity"
                className="vc-focus-ring rounded underline decoration-[var(--color-border-strong)] underline-offset-4 transition hover:text-[var(--color-ink)]"
              >
                Preview editor shell &rarr;
              </Link>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <HeroBoardComposition />
          </div>
        </div>
      </section>

      {/* C. Interactive Product Preview (Goals → Scenes → Finished Board) */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8">
        <motion.div {...FADE_IN_UP} className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-[var(--color-accent)] uppercase">
            Product Preview
          </p>
          <h2 className="vc-font-display mt-3 text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            From quiet ideas to a finished board.
          </h2>
          <p className="mt-3 text-base text-[var(--color-muted)]">
            Move through each stage to see how a rough intention becomes a cohesive visual
            composition.
          </p>
        </motion.div>

        <div className="mt-8">
          <Tabs
            ariaLabel="Product workflow preview"
            activeTab={activeJourneyStep}
            onChange={setActiveJourneyStep}
            tabs={PRODUCT_JOURNEY_STEPS.map((step) => ({
              id: step.id,
              label: `${step.step} · ${step.title}`,
            }))}
          />
        </div>

        <div className="mt-6 rounded-[var(--radius-2xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)] sm:p-8 lg:p-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentJourney.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: MOTION_EASE }}
              className="grid items-center gap-8 lg:grid-cols-12"
            >
              <div className="lg:col-span-5">
                <span className="text-xs font-semibold text-[var(--color-accent)]">
                  Step {currentJourney.step}
                </span>
                <h3 className="vc-font-display mt-2 text-3xl text-[var(--color-ink)] sm:text-4xl">
                  {currentJourney.heading}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)] sm:text-base">
                  {currentJourney.description}
                </p>
                <div className="mt-6">
                  <Link to="/editor/year-of-clarity">
                    <Button
                      variant="outline"
                      size="sm"
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      Open editor shell
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                {currentJourney.id === 'goals' && (
                  <div className="space-y-3">
                    {currentJourney.sampleGoals.map((goal) => (
                      <div
                        key={goal.text}
                        className="flex items-start justify-between gap-4 rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4"
                      >
                        <div>
                          <Badge variant="neutral" size="sm">
                            {goal.category}
                          </Badge>
                          <p className="mt-2 text-sm font-medium text-[var(--color-ink)]">
                            {goal.text}
                          </p>
                        </div>
                        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--color-accent-muted)]" />
                      </div>
                    ))}
                  </div>
                )}

                {currentJourney.id === 'scenes' && (
                  <div className="grid gap-3.5 sm:grid-cols-3">
                    {currentJourney.sampleScenes.map((item) => (
                      <div
                        key={item.title}
                        className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-canvas)]"
                      >
                        <BoardArt scene={item.scene} className="aspect-[4/3] w-full" />
                        <div className="p-3.5">
                          <p className="text-xs font-semibold text-[var(--color-ink)]">
                            {item.title}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-muted)]">
                            {item.mood}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {currentJourney.id === 'board' && (
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] shadow-[var(--shadow-sm)]">
                    <BoardMosaic
                      palette="clay"
                      scenes={['studio', 'arch', 'coast']}
                      label="2027 Clarity"
                    />
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* D. Features */}
      <section
        id="features"
        className="scroll-mt-20 border-y border-[var(--color-border)] bg-[var(--color-surface)]/70"
      >
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8">
          <motion.div {...FADE_IN_UP} className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-[var(--color-accent)] uppercase">
              Capabilities
            </p>
            <h2 className="vc-font-display mt-3 text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
              Everything you need, nothing that gets in the way.
            </h2>
          </motion.div>

          <motion.div
            variants={STAGGER_CONTAINER}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.15 }}
            className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <motion.div key={feature.title} variants={STAGGER_ITEM}>
                  <Card padded className="h-full bg-[var(--color-surface)]">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-[var(--color-ink)]">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
                      {feature.description}
                    </p>
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* E. How it works */}
      <section
        id="how-it-works"
        className="scroll-mt-20 mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8"
      >
        <motion.div {...FADE_IN_UP} className="max-w-xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-[var(--color-accent)] uppercase">
            How it works
          </p>
          <h2 className="vc-font-display mt-3 text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            Three calm steps to visual clarity.
          </h2>
        </motion.div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <motion.div
              key={item.step}
              {...FADE_IN_UP}
              className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
            >
              <span className="vc-font-display text-4xl text-[var(--color-accent)]">
                {item.step}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-[var(--color-ink)]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
                {item.description}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* F. Template preview gallery */}
      <section
        id="templates"
        className="scroll-mt-20 border-t border-[var(--color-border)] bg-[var(--color-surface-elevated)]"
      >
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-[var(--color-accent)] uppercase">
                Templates
              </p>
              <h2 className="vc-font-display mt-3 text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
                Curated starting points for every chapter.
              </h2>
            </div>

            <Tabs
              ariaLabel="Filter templates by category"
              activeTab={selectedCategory}
              onChange={setSelectedCategory}
              tabs={SAMPLE_CATEGORIES.map((cat) => ({ id: cat, label: cat }))}
            />
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTemplates.map((tpl) => (
              <motion.div key={tpl.id} layout>
                <Card interactive className="group flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--color-border)]">
                    <BoardMosaic
                      palette={tpl.palette}
                      scenes={tpl.scenes}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-[var(--color-ink)]/0 opacity-0 transition-all duration-200 group-focus-within:bg-[var(--color-ink)]/25 group-focus-within:opacity-100 group-hover:bg-[var(--color-ink)]/25 group-hover:opacity-100">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="bg-white text-[var(--color-ink)] shadow-[var(--shadow-md)] hover:bg-[var(--color-canvas)]"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => setPreviewTemplate(tpl)}
                      >
                        Preview template
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral" size="sm">
                        {tpl.category}
                      </Badge>
                      <span className="text-[11px] text-[var(--color-subtle)]">{tpl.format}</span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[var(--color-ink)]">
                      {tpl.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted)]">
                      {tpl.description}
                    </p>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* G. Final CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="rounded-[var(--radius-2xl)] border border-[var(--color-border)] bg-[var(--color-tint-sand)] px-6 py-14 text-center sm:px-12 sm:py-20">
          <h2 className="vc-font-display mx-auto max-w-2xl text-4xl leading-tight text-[var(--color-ink)] sm:text-5xl">
            Give your next chapter a place to take shape.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[var(--color-muted)] sm:text-base">
            Start with a guided template or explore the workspace preview to see how VisionCraft
            brings clarity to your ideas.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/register">
              <Button variant="primary" size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Create your vision board
              </Button>
            </Link>
            <Link to="/dashboard">
              <Button variant="secondary" size="lg">
                Explore workspace preview
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Template Preview Modal */}
      <Modal
        open={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        title={previewTemplate?.title}
        description={previewTemplate?.description}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPreviewTemplate(null)}>
              Close
            </Button>
            <Link to="/editor/year-of-clarity" onClick={() => setPreviewTemplate(null)}>
              <Button variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Open in editor preview
              </Button>
            </Link>
          </>
        }
      >
        {previewTemplate && (
          <div className="space-y-4">
            <div className="aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)]">
              <BoardMosaic
                palette={previewTemplate.palette}
                scenes={previewTemplate.scenes}
                label={previewTemplate.format}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
              <Badge variant="neutral">{previewTemplate.category}</Badge>
              <span>{previewTemplate.format}</span>
              <span>&middot;</span>
              <span>{previewTemplate.elements} sample elements</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default HomePage;
