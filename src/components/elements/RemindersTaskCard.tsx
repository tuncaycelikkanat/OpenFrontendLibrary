'use client';

import * as React from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  Reorder,
  motion,
  useReducedMotion,
} from 'framer-motion';
import { ArrowUp, Plus, RotateCcw, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type RemindersTheme = 'auto' | 'light' | 'dark';
export type RemindersAccentPreset = 'amber' | 'rose' | 'sage' | 'cobalt';

export interface ReminderTaskItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface RemindersTaskCardProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** Top-left header title (default: "Reminders") */
  headerTitle?: string;
  /** Timestamp or subtitle shown under the header title (default: "14:17") */
  time?: string;
  /** Whether to show the timestamp below the header title (default: true) */
  showTimestamp?: boolean;
  /** Top-right action pill label (default: "Done") */
  doneLabel?: string;
  /** Main sheet heading (default: "Tasks for Today") */
  heading?: string;
  /** Controlled task list */
  tasks?: ReminderTaskItem[];
  /** Initial tasks for uncontrolled usage */
  defaultTasks?: ReminderTaskItem[];
  /** Called whenever the task list changes (toggle, add, edit, delete, reorder) */
  onTasksChange?: (tasks: ReminderTaskItem[]) => void;
  /** Called when a single task is toggled */
  onToggleTask?: (task: ReminderTaskItem) => void;
  /** Called when a new task is added */
  onAddTask?: (task: ReminderTaskItem) => void;
  /** Called when a task is deleted */
  onDeleteTask?: (task: ReminderTaskItem) => void;
  /** Called when the Done pill button is pressed */
  onDone?: (tasks: ReminderTaskItem[]) => void;
  /** Enable or disable the morphing add-task FAB (default: true) */
  allowAdd?: boolean;
  /** Enable or disable drag-to-reorder (default: true) */
  allowReorder?: boolean;
  /** Enable subtle Web Audio tactile micro-clicks (default: false) */
  soundEnabled?: boolean;
  /** Placeholder text for the inline new-task composer */
  addPlaceholder?: string;
  /** Header gradient accent preset (default: "amber") */
  accentPreset?: RemindersAccentPreset;
  /** Surface color theme (default: "auto") */
  theme?: RemindersTheme;
}

export const DEFAULT_REMINDER_TASKS: ReminderTaskItem[] = [
  { id: 'task-1', label: 'Update portfolio website.', completed: true },
  { id: 'task-2', label: 'Reply to client feedback.', completed: true },
  { id: 'task-3', label: 'Schedule X posts.', completed: true },
  { id: 'task-4', label: 'Export assets for dev handoff.', completed: false },
  { id: 'task-5', label: 'Boost top-performing post.', completed: false },
];

// Exact SVG path length for "M2.3 6.2L4.9 8.7L9.7 3.5" (Safari-safe, no pathLength="1")
const CHECK_PATH_LENGTH = 11.4;

function playMicroClick(kind: 'check' | 'uncheck' | 'tap') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    osc.type = 'sine';
    if (kind === 'check') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.045);
    } else if (kind === 'uncheck') {
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);
    } else {
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.03);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // Ignore audio context restrictions gracefully
  }
}

const SCOPED_STYLES = `
[data-rtc-root] {
  --rtc-shadow: 0 2px 6px -1px rgba(45, 30, 12, 0.05), 0 24px 48px -20px rgba(45, 30, 12, 0.11);
  --rtc-outer-rim: rgba(45, 30, 12, 0.06);
  --rtc-outer-top-specular: rgba(255, 252, 240, 0.48);
  --rtc-sheet-bg: #FEF7ED;
  --rtc-sheet-border: rgba(255, 255, 255, 0.78);
  --rtc-sheet-edge: rgba(140, 92, 32, 0.08);
  --rtc-header-title: #1C130A;
  --rtc-header-sub: #744B1A;
  --rtc-pill-bg: rgba(255, 232, 168, 0.44);
  --rtc-pill-bg-hover: rgba(255, 240, 194, 0.62);
  --rtc-pill-border: rgba(255, 248, 224, 0.54);
  --rtc-pill-text: #1C130A;
  --rtc-heading: #1F150A;
  --rtc-text-checked: #1E150A;
  --rtc-text-unchecked: #847C71;
  --rtc-circle-checked-bg: #1C140A;
  --rtc-circle-checked-fg: #FEF7ED;
  --rtc-circle-unchecked-border: #9B948B;
  --rtc-circle-unchecked-hover: #6E665C;
  --rtc-fab-bg: #FEF8F0;
  --rtc-fab-bg-hover: #FFFDF9;
  --rtc-fab-border: #EFD3B4;
  --rtc-fab-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 2px 8px -2px rgba(180, 130, 70, 0.14);
  --rtc-fab-icon: #1C130A;
  --rtc-input-bg: #FAF0E2;
  --rtc-input-border: #E8D5BC;
  --rtc-delete-fg: #A39A8E;
  --rtc-delete-hover-fg: #1E150A;
  --rtc-delete-hover-bg: rgba(30, 21, 10, 0.06);
  --rtc-drag-shadow: 0 10px 24px -8px rgba(38, 24, 10, 0.14);
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #FCD5A4 0%, rgba(252, 213, 164, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #FED435 0%, rgba(254, 212, 53, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #FEE238 0%, rgba(254, 226, 56, 0) 66%),
    radial-gradient(46% 78% at 88% 12%, #FB9F29 0%, rgba(251, 159, 41, 0) 68%),
    linear-gradient(108deg, #FCCA85 0%, #FCB638 38%, #FBA42E 72%, #FCC636 100%);
}

[data-rtc-root][data-rtc-accent="rose"] {
  --rtc-header-sub: #752B3B;
  --rtc-fab-border: #F3D0D6;
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #FDC9BC 0%, rgba(253, 201, 188, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #FFAFBF 0%, rgba(255, 175, 191, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #FFD4B8 0%, rgba(255, 212, 184, 0) 66%),
    linear-gradient(108deg, #F9A89B 0%, #F48696 42%, #EC7388 74%, #F8A4AE 100%);
}

[data-rtc-root][data-rtc-accent="sage"] {
  --rtc-header-sub: #2B5939;
  --rtc-fab-border: #CFE5D5;
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #D8F2C4 0%, rgba(216, 242, 196, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #B4E8A4 0%, rgba(180, 232, 164, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #DFF7AA 0%, rgba(223, 247, 170, 0) 66%),
    linear-gradient(108deg, #B6E3A6 0%, #8FD488 42%, #73C27A 74%, #A9DE96 100%);
}

[data-rtc-root][data-rtc-accent="cobalt"] {
  --rtc-header-sub: #1E4478;
  --rtc-fab-border: #CBDDF5;
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #C8E5FF 0%, rgba(200, 229, 255, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #9ECBFF 0%, rgba(158, 203, 255, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #BCE9FF 0%, rgba(188, 233, 255, 0) 66%),
    linear-gradient(108deg, #A3CFFF 0%, #7BB4FA 42%, #649EF5 74%, #8FC6FC 100%);
}

.dark [data-rtc-root][data-rtc-theme="auto"],
[data-rtc-root][data-rtc-theme="dark"] {
  --rtc-shadow: 0 1px 2px rgba(0, 0, 0, 0.5), 0 24px 48px -20px rgba(0, 0, 0, 0.65);
  --rtc-outer-rim: rgba(255, 244, 226, 0.09);
  --rtc-outer-top-specular: rgba(255, 245, 215, 0.24);
  --rtc-sheet-bg: #181512;
  --rtc-sheet-border: rgba(255, 244, 226, 0.09);
  --rtc-sheet-edge: rgba(0, 0, 0, 0.45);
  --rtc-header-title: #1B130A;
  --rtc-header-sub: #5E3A12;
  --rtc-pill-bg: rgba(28, 20, 12, 0.16);
  --rtc-pill-bg-hover: rgba(28, 20, 12, 0.25);
  --rtc-pill-border: rgba(255, 240, 200, 0.26);
  --rtc-pill-text: #1B130A;
  --rtc-heading: #FAF3E8;
  --rtc-text-checked: #F4ECE0;
  --rtc-text-unchecked: #8C8277;
  --rtc-circle-checked-bg: #F6A93B;
  --rtc-circle-checked-fg: #1B140C;
  --rtc-circle-unchecked-border: #5E554B;
  --rtc-circle-unchecked-hover: #9C9184;
  --rtc-fab-bg: #221D18;
  --rtc-fab-bg-hover: #2A241E;
  --rtc-fab-border: rgba(255, 244, 226, 0.12);
  --rtc-fab-shadow: inset 0 1px 0 rgba(255, 244, 226, 0.08), 0 2px 6px rgba(0, 0, 0, 0.36);
  --rtc-fab-icon: #FAF3E8;
  --rtc-input-bg: #221D18;
  --rtc-input-border: rgba(255, 244, 226, 0.12);
  --rtc-delete-fg: #6E655B;
  --rtc-delete-hover-fg: #FAF3E8;
  --rtc-delete-hover-bg: rgba(250, 243, 232, 0.08);
  --rtc-drag-shadow: 0 12px 28px -8px rgba(0, 0, 0, 0.52);
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #E6AA60 0%, rgba(230, 170, 96, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #F0BE2E 0%, rgba(240, 190, 46, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #EDC834 0%, rgba(237, 200, 52, 0) 66%),
    linear-gradient(108deg, #D99B45 0%, #E09826 38%, #D47E1E 72%, #E3AA29 100%);
}

.dark [data-rtc-root][data-rtc-theme="auto"][data-rtc-accent="rose"],
[data-rtc-root][data-rtc-theme="dark"][data-rtc-accent="rose"] {
  --rtc-circle-checked-bg: #F28B9C;
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #E59B8E 0%, rgba(229, 155, 142, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #EB8FA3 0%, rgba(235, 143, 163, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #EBB196 0%, rgba(235, 177, 150, 0) 66%),
    linear-gradient(108deg, #D9847A 0%, #D96C7E 42%, #CC5A70 74%, #E08794 100%);
}

.dark [data-rtc-root][data-rtc-theme="auto"][data-rtc-accent="sage"],
[data-rtc-root][data-rtc-theme="dark"][data-rtc-accent="sage"] {
  --rtc-circle-checked-bg: #88D18B;
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #AED49A 0%, rgba(174, 212, 154, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #93CC84 0%, rgba(147, 204, 132, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #B8D989 0%, rgba(184, 217, 137, 0) 66%),
    linear-gradient(108deg, #95C486 0%, #72B56C 42%, #5CA362 74%, #89BF79 100%);
}

.dark [data-rtc-root][data-rtc-theme="auto"][data-rtc-accent="cobalt"],
[data-rtc-root][data-rtc-theme="dark"][data-rtc-accent="cobalt"] {
  --rtc-circle-checked-bg: #7BB4FA;
  --rtc-header-gradient:
    radial-gradient(56% 125% at 2% 66%, #9BC4EB 0%, rgba(155, 196, 235, 0) 68%),
    radial-gradient(54% 92% at 39% 6%, #7DB0EB 0%, rgba(125, 176, 235, 0) 70%),
    radial-gradient(48% 92% at 98% 94%, #92CBEB 0%, rgba(146, 203, 235, 0) 66%),
    linear-gradient(108deg, #82B0E6 0%, #5F96DE 42%, #4D83D6 74%, #75AAE6 100%);
}

[data-rtc-pill] {
  background-color: var(--rtc-pill-bg);
}
[data-rtc-pill]:hover {
  background-color: var(--rtc-pill-bg-hover);
}
[data-rtc-fab] {
  background-color: var(--rtc-fab-bg);
}
[data-rtc-fab]:hover {
  background-color: var(--rtc-fab-bg-hover);
}
[data-rtc-row]:hover [data-rtc-circle="unchecked"] {
  border-color: var(--rtc-circle-unchecked-hover);
}
[data-rtc-delete] {
  color: var(--rtc-delete-fg);
}
[data-rtc-delete]:hover {
  color: var(--rtc-delete-hover-fg);
  background-color: var(--rtc-delete-hover-bg);
}
`;

export const RemindersTaskCard = React.forwardRef<
  HTMLDivElement,
  RemindersTaskCardProps
>(function RemindersTaskCard(
  {
    headerTitle = 'Reminders',
    time = '14:17',
    showTimestamp = true,
    doneLabel = 'Done',
    heading = 'Tasks for Today',
    tasks: controlledTasks,
    defaultTasks = DEFAULT_REMINDER_TASKS,
    onTasksChange,
    onToggleTask,
    onAddTask,
    onDeleteTask,
    onDone,
    allowAdd = true,
    allowReorder = true,
    soundEnabled = false,
    addPlaceholder = 'Add a new task...',
    accentPreset = 'amber',
    theme = 'auto',
    className,
    style,
    ...props
  },
  ref
) {
  const prefersReducedMotion = useReducedMotion();
  const rawUid = React.useId();
  const uid = rawUid.replace(/:/g, '');
  const headingId = `${uid}-heading`;
  const inputId = `${uid}-add-input`;
  const fabMorphId = `${uid}-fab-morph`;

  const inputRef = React.useRef<HTMLInputElement>(null);
  const editInputRef = React.useRef<HTMLInputElement>(null);
  const progressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const undoTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [internalTasks, setInternalTasks] = React.useState<ReminderTaskItem[]>(
    () => defaultTasks
  );
  const [isAdding, setIsAdding] = React.useState(false);
  const [draftLabel, setDraftLabel] = React.useState('');
  const [hideCompleted, setHideCompleted] = React.useState(false);
  const [showProgressPulse, setShowProgressPulse] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingText, setEditingText] = React.useState('');
  const [deletedUndo, setDeletedUndo] = React.useState<{
    task: ReminderTaskItem;
    index: number;
  } | null>(null);

  const isControlled = controlledTasks !== undefined;
  const tasks = isControlled ? controlledTasks : internalTasks;

  const completedCount = React.useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );

  React.useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  const triggerProgressCue = React.useCallback(() => {
    setShowProgressPulse(true);
    if (progressTimerRef.current) clearTimeout(progressTimerRef.current);
    progressTimerRef.current = setTimeout(() => {
      setShowProgressPulse(false);
    }, 1800);
  }, []);

  const commitTasks = React.useCallback(
    (next: ReminderTaskItem[]) => {
      if (!isControlled) {
        setInternalTasks(next);
      }
      onTasksChange?.(next);
    },
    [isControlled, onTasksChange]
  );

  const handleToggle = React.useCallback(
    (taskId: string) => {
      let toggledItem: ReminderTaskItem | undefined;
      const next = tasks.map((item) => {
        if (item.id !== taskId) return item;
        toggledItem = { ...item, completed: !item.completed };
        return toggledItem;
      });
      commitTasks(next);
      if (toggledItem) {
        if (soundEnabled) {
          playMicroClick(toggledItem.completed ? 'check' : 'uncheck');
        }
        onToggleTask?.(toggledItem);
        triggerProgressCue();
      }
    },
    [tasks, commitTasks, onToggleTask, soundEnabled, triggerProgressCue]
  );

  const handleSubmitNewTask = React.useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      const trimmed = draftLabel.trim();
      if (!trimmed) {
        setIsAdding(false);
        return;
      }
      const newTask: ReminderTaskItem = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        label: trimmed,
        completed: false,
      };
      commitTasks([...tasks, newTask]);
      if (soundEnabled) playMicroClick('tap');
      onAddTask?.(newTask);
      setDraftLabel('');
      setIsAdding(false);
      triggerProgressCue();
    },
    [
      draftLabel,
      tasks,
      commitTasks,
      onAddTask,
      soundEnabled,
      triggerProgressCue,
    ]
  );

  const handleDelete = React.useCallback(
    (task: ReminderTaskItem, index: number) => {
      const next = tasks.filter((t) => t.id !== task.id);
      commitTasks(next);
      onDeleteTask?.(task);
      if (soundEnabled) playMicroClick('uncheck');
      setIsAdding(false);
      setDeletedUndo({ task, index });
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => {
        setDeletedUndo(null);
      }, 3500);
      triggerProgressCue();
    },
    [tasks, commitTasks, onDeleteTask, soundEnabled, triggerProgressCue]
  );

  const handleUndoDelete = React.useCallback(() => {
    if (!deletedUndo) return;
    const next = [...tasks];
    const insertAt = Math.min(deletedUndo.index, next.length);
    next.splice(insertAt, 0, deletedUndo.task);
    commitTasks(next);
    if (soundEnabled) playMicroClick('tap');
    setDeletedUndo(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  }, [deletedUndo, tasks, commitTasks, soundEnabled]);

  const handleStartEdit = React.useCallback((task: ReminderTaskItem) => {
    setEditingId(task.id);
    setEditingText(task.label);
  }, []);

  const handleCommitEdit = React.useCallback(() => {
    if (!editingId) return;
    const trimmed = editingText.trim();
    if (trimmed) {
      const next = tasks.map((t) =>
        t.id === editingId ? { ...t, label: trimmed } : t
      );
      commitTasks(next);
    }
    setEditingId(null);
    setEditingText('');
  }, [editingId, editingText, tasks, commitTasks]);

  const handleDoneClick = React.useCallback(() => {
    if (soundEnabled) playMicroClick('tap');
    if (isAdding) {
      if (draftLabel.trim()) {
        handleSubmitNewTask();
      } else {
        setIsAdding(false);
      }
      return;
    }
    onDone?.(tasks);
    setHideCompleted((prev) => !prev);
  }, [isAdding, draftLabel, handleSubmitNewTask, onDone, tasks, soundEnabled]);

  const handleOpenComposer = React.useCallback(() => {
    if (soundEnabled) playMicroClick('tap');
    setDeletedUndo(null);
    setIsAdding(true);
  }, [soundEnabled]);

  const handleCloseComposer = React.useCallback(() => {
    setDraftLabel('');
    setIsAdding(false);
  }, []);

  React.useEffect(() => {
    if (isAdding) {
      const frame = requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [isAdding]);

  React.useEffect(() => {
    if (editingId) {
      const frame = requestAnimationFrame(() => {
        editInputRef.current?.focus();
        editInputRef.current?.select();
      });
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [editingId]);

  const visibleTasks = React.useMemo(
    () => (hideCompleted ? tasks.filter((t) => !t.completed) : tasks),
    [tasks, hideCompleted]
  );

  const canDragReorder =
    allowReorder && !hideCompleted && editingId === null && !prefersReducedMotion;

  // Silky, deliberate critically damped springs + open/close asymmetry
  const morphSpring = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: 'spring' as const, stiffness: 320, damping: 30, mass: 0.95 };

  const listSpring = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: 'spring' as const, stiffness: 300, damping: 29, mass: 0.95 };

  const tactileSpring = prefersReducedMotion
    ? { duration: 0.01 }
    : { type: 'spring' as const, stiffness: 480, damping: 32, mass: 0.85 };

  const fastCloseEase = prefersReducedMotion
    ? { duration: 0.01 }
    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const };

  const headerSubText = React.useMemo(() => {
    if (showProgressPulse) {
      if (tasks.length > 0 && completedCount === tasks.length) {
        return 'All done';
      }
      return `${completedCount} of ${tasks.length} done`;
    }
    return time;
  }, [showProgressPulse, completedCount, tasks.length, time]);

  const pillText = !isAdding && hideCompleted ? 'Show all' : doneLabel;

  const fabMode: 'composer' | 'undo' | 'idle' =
    allowAdd && isAdding
      ? 'composer'
      : deletedUndo
        ? 'undo'
        : 'idle';

  const renderTaskRowContent = (task: ReminderTaskItem, index: number) => {
    const isEditing = editingId === task.id;
    return (
      <div
        data-rtc-row=""
        className="group flex w-full items-center gap-3 rounded-xl py-0.5"
      >
        <motion.button
          type="button"
          role="checkbox"
          aria-checked={task.completed}
          aria-label={task.label}
          onClick={() => handleToggle(task.id)}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.86 }}
          transition={tactileSpring}
          data-rtc-circle={task.completed ? 'checked' : 'unchecked'}
          className="relative flex h-[19px] w-[19px] shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{
            backgroundColor: task.completed
              ? 'var(--rtc-circle-checked-bg)'
              : 'transparent',
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: task.completed
              ? 'var(--rtc-circle-checked-bg)'
              : 'var(--rtc-circle-unchecked-border)',
          }}
        >
          <AnimatePresence initial={false}>
            {task.completed ? (
              <motion.svg
                key="check"
                viewBox="0 0 12 12"
                fill="none"
                className="h-2.5 w-2.5"
                initial={
                  prefersReducedMotion ? false : { scale: 0.72, opacity: 0 }
                }
                animate={{ scale: 1, opacity: 1 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { scale: 0.6, opacity: 0, transition: fastCloseEase }
                }
                transition={tactileSpring}
              >
                <motion.path
                  d="M2.3 6.2L4.9 8.7L9.7 3.5"
                  stroke="var(--rtc-circle-checked-fg)"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={CHECK_PATH_LENGTH}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { strokeDashoffset: CHECK_PATH_LENGTH }
                  }
                  animate={{ strokeDashoffset: 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.01 }
                      : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                  }
                />
              </motion.svg>
            ) : null}
          </AnimatePresence>
        </motion.button>

        {isEditing ? (
          <input
            ref={editInputRef}
            type="text"
            value={editingText}
            aria-label="Edit task label"
            onChange={(e) => setEditingText(e.target.value)}
            onBlur={handleCommitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCommitEdit();
              } else if (e.key === 'Escape') {
                setEditingId(null);
                setEditingText('');
              }
            }}
            className="min-w-0 flex-1 rounded-md px-1.5 py-0 text-base font-normal leading-snug tracking-[-0.015em] outline-none ring-1 ring-ring"
            style={{
              backgroundColor: 'var(--rtc-input-bg)',
              color: 'var(--rtc-heading)',
            }}
          />
        ) : (
          <motion.button
            type="button"
            onClick={() => handleToggle(task.id)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              handleStartEdit(task);
            }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.992 }}
            transition={tactileSpring}
            className="min-w-0 flex-1 cursor-pointer truncate text-left text-base font-normal leading-snug tracking-[-0.015em] outline-none focus-visible:underline"
            style={{
              color: task.completed
                ? 'var(--rtc-text-checked)'
                : 'var(--rtc-text-unchecked)',
              transition: prefersReducedMotion
                ? undefined
                : 'color 160ms ease-out',
            }}
            title="Click to toggle, double-click to edit"
          >
            {task.label}
          </motion.button>
        )}

        {!isEditing ? (
          <button
            type="button"
            data-rtc-delete=""
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(task, index);
            }}
            aria-label={`Delete "${task.label}"`}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <LayoutGroup id={uid}>
      <div
        ref={ref}
        data-rtc-root=""
        data-rtc-theme={theme}
        data-rtc-accent={accentPreset}
        aria-labelledby={headingId}
        className={cn(
          'relative w-full max-w-[420px] overflow-hidden rounded-[56px] font-sans antialiased select-none',
          className
        )}
        style={{
          backgroundColor: 'var(--rtc-sheet-bg)',
          boxShadow: 'var(--rtc-shadow)',
          ...style,
        }}
        {...props}
      >
        <style>{SCOPED_STYLES}</style>

        {/* Scoped header gradient backdrop — isolated to top band so zero amber ever bleeds at bottom/side edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[160px]"
          style={{ background: 'var(--rtc-header-gradient)' }}
        />

        {/* Machined 1px specular outer hairline rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-40 rounded-[56px]"
          style={{
            boxShadow:
              'inset 0 0 0 1px var(--rtc-outer-rim), inset 0 1px 0 var(--rtc-outer-top-specular)',
          }}
        />

        {/* Top warm gradient header (~26.4% of card height) */}
        <div className="relative z-10 flex items-center justify-between px-8 pt-8 pb-12">
          <div className="min-w-0 pr-3">
            <div
              className="truncate text-base font-medium leading-none tracking-tight"
              style={{ color: 'var(--rtc-header-title)' }}
            >
              {headerTitle}
            </div>
            {showTimestamp && headerSubText ? (
              <div className="relative mt-2 h-3.5 overflow-hidden">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={headerSubText}
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, y: 7, filter: 'blur(2px)' }
                    }
                    animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            y: -7,
                            filter: 'blur(2px)',
                            transition: fastCloseEase,
                          }
                    }
                    transition={morphSpring}
                    className="text-xs font-medium tabular-nums leading-none tracking-tight"
                    style={{ color: 'var(--rtc-header-sub)' }}
                  >
                    {headerSubText}
                  </motion.div>
                </AnimatePresence>
              </div>
            ) : null}
          </div>

          <motion.button
            type="button"
            layout={!prefersReducedMotion}
            data-rtc-pill=""
            onClick={handleDoneClick}
            aria-pressed={!isAdding && hideCompleted}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
            transition={morphSpring}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full px-3.5 text-xs font-medium tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
            style={{
              borderWidth: '1px',
              borderStyle: 'solid',
              borderColor: 'var(--rtc-pill-border)',
              color: 'var(--rtc-pill-text)',
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={pillText}
                initial={
                  prefersReducedMotion
                    ? false
                    : { opacity: 0, y: 5, filter: 'blur(2px)' }
                }
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        y: -5,
                        filter: 'blur(2px)',
                        transition: fastCloseEase,
                      }
                }
                transition={morphSpring}
                className="inline-block whitespace-nowrap"
              >
                {pillText}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>

        {/* Overlapping cream task sheet (~73.6% of card height) */}
        <div
          className={cn(
            'relative z-20 -mt-5 min-h-[280px] rounded-t-[36px] px-8 pt-8',
            fabMode === 'composer' ? 'pb-24' : 'pb-9'
          )}
          style={{
            backgroundColor: 'var(--rtc-sheet-bg)',
            boxShadow:
              'inset 0 1px 0 var(--rtc-sheet-border), 0 -1px 0 var(--rtc-sheet-edge)',
          }}
        >
          <h2
            id={headingId}
            className="text-2xl font-semibold leading-none tracking-[-0.025em]"
            style={{ color: 'var(--rtc-heading)' }}
          >
            {heading}
          </h2>

          <Reorder.Group
            axis="y"
            values={visibleTasks}
            onReorder={(reordered) => {
              if (canDragReorder) {
                commitTasks(reordered);
              }
            }}
            className="relative mt-6 flex flex-col gap-3.5 pr-14"
            aria-label={heading}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {visibleTasks.map((task, index) => (
                <Reorder.Item
                  key={task.id}
                  value={task}
                  dragListener={canDragReorder}
                  layout={!prefersReducedMotion ? 'position' : false}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, x: -16, filter: 'blur(3px)' }
                  }
                  animate={{
                    opacity: 1,
                    x: 0,
                    filter: 'blur(0px)',
                    transition: prefersReducedMotion
                      ? { duration: 0.01 }
                      : {
                          x: {
                            type: 'spring',
                            stiffness: 310,
                            damping: 28,
                            mass: 0.9,
                            delay: Math.min(index * 0.045, 0.18),
                          },
                          opacity: {
                            duration: 0.24,
                            ease: [0.22, 1, 0.36, 1],
                            delay: Math.min(index * 0.045, 0.18),
                          },
                          filter: {
                            duration: 0.24,
                            ease: [0.22, 1, 0.36, 1],
                            delay: Math.min(index * 0.045, 0.18),
                          },
                          layout: listSpring,
                        },
                  }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          x: -12,
                          filter: 'blur(2px)',
                          transition: fastCloseEase,
                        }
                  }
                  whileDrag={
                    canDragReorder
                      ? {
                          scale: 1.02,
                          boxShadow: 'var(--rtc-drag-shadow)',
                          backgroundColor: 'var(--rtc-sheet-bg)',
                          borderRadius: '12px',
                          zIndex: 30,
                        }
                      : undefined
                  }
                  transition={{ layout: listSpring }}
                  className="relative"
                >
                  {renderTaskRowContent(task, index)}
                </Reorder.Item>
              ))}
            </AnimatePresence>
          </Reorder.Group>

          {visibleTasks.length === 0 ? (
            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={morphSpring}
              className="mt-3 text-base"
              style={{ color: 'var(--rtc-text-unchecked)' }}
            >
              All tasks completed.
            </motion.p>
          ) : null}

          {/* Shared-element morphing bottom-right FAB / Inline Composer / Undo Pill */}
          {allowAdd || deletedUndo ? (
            <div className="pointer-events-none absolute inset-x-8 bottom-8 z-30 flex justify-end">
              {fabMode === 'composer' ? (
                <motion.form
                  key="composer"
                  layoutId={prefersReducedMotion ? undefined : fabMorphId}
                  onSubmit={handleSubmitNewTask}
                  transition={morphSpring}
                  className="pointer-events-auto flex h-[50px] w-full items-center gap-2 rounded-full pl-4 pr-2"
                  style={{
                    backgroundColor: 'var(--rtc-fab-bg)',
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: 'var(--rtc-fab-border)',
                    boxShadow: 'var(--rtc-fab-shadow)',
                  }}
                >
                  <label htmlFor={inputId} className="sr-only">
                    New task
                  </label>
                  <motion.input
                    ref={inputRef}
                    id={inputId}
                    type="text"
                    value={draftLabel}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        handleCloseComposer();
                      }
                    }}
                    placeholder={addPlaceholder}
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.14, delay: 0.06 }
                    }
                    className="min-w-0 flex-1 bg-transparent text-sm font-normal outline-none"
                    style={{ color: 'var(--rtc-heading)' }}
                  />

                  <AnimatePresence mode="popLayout" initial={false}>
                    {draftLabel.trim().length > 0 ? (
                      <motion.button
                        key="submit"
                        type="submit"
                        aria-label="Add task"
                        initial={
                          prefersReducedMotion
                            ? false
                            : { scale: 0.7, opacity: 0 }
                        }
                        animate={{ scale: 1, opacity: 1 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : {
                                scale: 0.7,
                                opacity: 0,
                                transition: fastCloseEase,
                              }
                        }
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: 0.92 }
                        }
                        transition={tactileSpring}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        style={{
                          backgroundColor: 'var(--rtc-circle-checked-bg)',
                          color: 'var(--rtc-circle-checked-fg)',
                        }}
                      >
                        <ArrowUp
                          className="h-4 w-4"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </motion.button>
                    ) : (
                      <motion.button
                        key="close"
                        type="button"
                        onClick={handleCloseComposer}
                        aria-label="Close new task input"
                        initial={
                          prefersReducedMotion
                            ? false
                            : { scale: 0.8, opacity: 0 }
                        }
                        animate={{ scale: 1, opacity: 1 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0 }
                            : {
                                scale: 0.8,
                                opacity: 0,
                                transition: fastCloseEase,
                              }
                        }
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: 0.92 }
                        }
                        transition={tactileSpring}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        style={{ color: 'var(--rtc-text-unchecked)' }}
                      >
                        <X
                          className="h-4 w-4"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </motion.button>
                    )}
                  </AnimatePresence>
                </motion.form>
              ) : fabMode === 'undo' ? (
                <motion.button
                  key="undo"
                  type="button"
                  layoutId={prefersReducedMotion ? undefined : fabMorphId}
                  data-rtc-fab=""
                  onClick={handleUndoDelete}
                  transition={morphSpring}
                  className="pointer-events-auto flex h-[50px] cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-medium tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: 'var(--rtc-fab-border)',
                    boxShadow: 'var(--rtc-fab-shadow)',
                    color: 'var(--rtc-fab-icon)',
                  }}
                >
                  <RotateCcw
                    className="h-3.5 w-3.5 shrink-0"
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">Undo delete</span>
                </motion.button>
              ) : allowAdd ? (
                <motion.button
                  key="idle-fab"
                  type="button"
                  layoutId={prefersReducedMotion ? undefined : fabMorphId}
                  data-rtc-fab=""
                  onClick={handleOpenComposer}
                  aria-label="Add a new task"
                  aria-expanded={false}
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
                  transition={morphSpring}
                  className="pointer-events-auto flex h-[50px] w-[50px] cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{
                    borderWidth: '1.5px',
                    borderStyle: 'solid',
                    borderColor: 'var(--rtc-fab-border)',
                    boxShadow: 'var(--rtc-fab-shadow)',
                    color: 'var(--rtc-fab-icon)',
                  }}
                >
                  <Plus
                    className="h-5 w-5"
                    strokeWidth={1.65}
                    aria-hidden="true"
                  />
                </motion.button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </LayoutGroup>
  );
});

RemindersTaskCard.displayName = 'RemindersTaskCard';

export { RemindersTaskCard as component, RemindersTaskCard as Component };
export default RemindersTaskCard;
