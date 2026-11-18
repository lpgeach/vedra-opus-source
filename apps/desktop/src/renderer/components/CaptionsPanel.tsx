import { createId, formatSrt, formatVtt, parseCaptions } from '@eloquent/model';
import type { AudioObject, CaptionCue, VideoObject } from '@eloquent/model';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { PEAK_STEP, useAudioAnalysis, waveformPath } from '../audio-analysis';
import { assetUrl, editor, selectedObjects, useEditor } from '../project-store';
import type { CurrentSlide, OpenProject } from '../project-store';
import { NumericInput } from './NumericInput';

type Media = AudioObject | VideoObject;
/** How long a caption added at the cursor lasts, at most. */
const NEW_CAPTION = 2;
/** The shortest a caption can be made by editing its times. */
const SHORTEST = 0.05;
const hundredth = (seconds: number) => Math.round(seconds * 100) / 100;
const clock = (seconds: number) => {
  const whole = Math.max(0, seconds);
  const m = Math.floor(whole / 60);
  return `${m}:${(whole - m * 60).toFixed(2).padStart(5, '0')}`;
};

/**
 * Closed captions for the selected sound or video (docs/briefs/P6.4-captions.md):
 * its waveform with the captions over it, a cursor that playback moves, and
 * the captions as rows to edit. Times are in the media file's own seconds.
 */
export function CaptionsPanel({
  open,
  current,
}: {
  open: OpenProject;
  current: CurrentSlide | undefined;
}) {
  const { selection } = useEditor();
  const selected = selectedObjects(current?.slide, selection);
  const media =
    selected.length === 1 && (selected[0]!.type === 'audio' || selected[0]!.type === 'video')
      ? (selected[0] as Media)
      : null;
  if (!media) {
    return (
      <p className="placeholder" data-testid="captions-empty">
        Select a sound or a video to write its captions.
      </p>
    );
  }
  // A fresh editor for each object, so its cursor and playback start afresh.
  return <MediaCaptions key={media.id} open={open} media={media} />;
}

function MediaCaptions({ open, media }: { open: OpenProject; media: Media }) {
  const url = assetUrl(open.session, media.props.asset);
  const analysis = useAudioAnalysis(url);
  const length = media.props.length;
  const cues = media.props.captions;
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const focusNew = useRef<string | null>(null);

  const setCaptions = (next: CaptionCue[], label = 'Edit captions') => {
    editor.beginGesture(label);
    try {
      open.history.execute('object.update', {
        objectId: media.id,
        changes: { props: { captions: [...next].sort((a, b) => a.start - b.start) } } as never,
      });
    } finally {
      editor.commitGesture();
    }
  };
  const change = (id: string, edit: (cue: CaptionCue) => CaptionCue) =>
    setCaptions(cues.map((cue) => (cue.id === id ? edit(cue) : cue)));
  // Each time field moves only its own end, kept inside the file and after the
  // other end, so typing a number digit by digit never pushes the other one.
  const setStart = (id: string, seconds: number) =>
    change(id, (cue) => ({
      ...cue,
      start: hundredth(Math.min(Math.max(0, seconds), cue.end - SHORTEST)),
    }));
  const setEnd = (id: string, seconds: number) =>
    change(id, (cue) => ({
      ...cue,
      end: hundredth(Math.max(Math.min(length, seconds), cue.start + SHORTEST)),
    }));
  // While a time is being typed, the rows keep their places (the saved list is
  // always in order), so the row being edited does not jump away from the typing.
  const [held, setHeld] = useState<string[] | null>(null);
  const rows = held
    ? [
        ...held.flatMap((id) => cues.filter((cue) => cue.id === id)),
        ...cues.filter((cue) => !held.includes(cue.id)),
      ]
    : cues;
  const hold = () => setHeld((was) => was ?? cues.map((cue) => cue.id));
  const release = () => setHeld(null);

  // Playback: the cursor follows the sound.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const follow = () => {
      const element = player.current;
      if (element) setCursor(element.currentTime);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => () => player.current?.pause(), []);

  const play = () => {
    const element = player.current;
    if (!element) return;
    if (playing) {
      element.pause();
      return;
    }
    element.currentTime = cursor >= length - 0.01 ? 0 : cursor;
    void element.play().catch(() => setPlaying(false));
  };

  const pointAt = (event: ReactPointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = Math.min(length, Math.max(0, ((event.clientX - box.left) / box.width) * length));
    setCursor(at);
    if (player.current) player.current.currentTime = at;
    const under = cues.find((cue) => cue.start <= at && at < cue.end);
    setChosen(under?.id ?? null);
  };

  const add = () => {
    const start = hundredth(Math.min(cursor, length - SHORTEST));
    const end = hundredth(Math.min(length, start + NEW_CAPTION));
    const cue: CaptionCue = { id: createId('caption'), start, end, text: '' };
    focusNew.current = cue.id;
    setChosen(cue.id);
    setCaptions([...cues, cue], 'Add caption');
  };

  const importFile = async () => {
    try {
      const file = await window.eloquent.project.openCaptions();
      if (!file) return;
      const { cues: read, problems } = parseCaptions(file.text);
      const fits = read.filter((cue) => cue.start < length);
      const trimmed = fits.map((cue) => ({ ...cue, end: Math.min(cue.end, length) }));
      const dropped = read.length - fits.length;
      setCaptions(trimmed, 'Import captions');
      const parts = [
        `${trimmed.length} caption${trimmed.length === 1 ? '' : 's'} from ${file.fileName}${cues.length > 0 ? `, in place of the ${cues.length} there were (undo brings them back)` : ''}.`,
        dropped > 0 ? `${dropped} started after the media ends and were left out.` : '',
        ...problems,
      ].filter(Boolean);
      setNotice(parts.join(' '));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  };

  const exportFile = async () => {
    try {
      // A caption still waiting for its words would make an unreadable file.
      const written = cues.filter((cue) => cue.text.trim() !== '');
      const saved = await window.eloquent.project.saveCaptions({
        defaultName: `${media.name}.vtt`,
        vtt: formatVtt(written),
        srt: formatSrt(written),
      });
      if (saved) setNotice(`Saved ${written.length} captions to ${saved}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  };

  const wave = analysis ? waveformPath(analysis.peaks, 0, analysis.length) : null;
  const width = Math.max(1, Math.ceil(length / PEAK_STEP));
  const underCursor = cues.find((cue) => cue.start <= cursor && cursor < cue.end)?.id;

  return (
    <div className="captions" data-testid="captions-panel">
      <audio
        ref={player}
        src={url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        hidden
      />
      <div className="captions-toolbar" role="toolbar" aria-label="Captions">
        <button type="button" onClick={play} aria-pressed={playing}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <span className="captions-time" data-testid="captions-cursor">
          {clock(cursor)} / {clock(length)}
        </span>
        <button type="button" onClick={add}>
          Add caption
        </button>
        <button type="button" onClick={() => void importFile()}>
          Import captions…
        </button>
        <button type="button" disabled={cues.length === 0} onClick={() => void exportFile()}>
          Export captions…
        </button>
      </div>
      <svg
        className="captions-wave"
        data-testid="captions-wave"
        viewBox={`0 0 ${width} 100`}
        preserveAspectRatio="none"
        role="slider"
        aria-label="Caption position"
        aria-valuemin={0}
        aria-valuemax={length}
        aria-valuenow={hundredth(cursor)}
        onPointerDown={pointAt}
      >
        {wave && (
          <path
            className="captions-wave-shape"
            d={wave.d}
            transform={`scale(${width / Math.max(1, wave.points)} 1)`}
          />
        )}
        {cues.map((cue) => (
          <rect
            key={cue.id}
            className="captions-block"
            data-testid="captions-block"
            aria-selected={cue.id === chosen}
            x={cue.start / PEAK_STEP}
            width={Math.max(1, (cue.end - cue.start) / PEAK_STEP)}
            y={4}
            height={92}
          />
        ))}
        <line
          className="captions-cursor"
          x1={cursor / PEAK_STEP}
          x2={cursor / PEAK_STEP}
          y1={0}
          y2={100}
        />
      </svg>
      {notice && (
        <p className="captions-notice" role="status" data-testid="captions-notice">
          {notice}
        </p>
      )}
      {cues.length === 0 ? (
        <p className="muted">
          No captions yet. Play the sound, then Add caption where it should start, or import a VTT
          or SRT file.
        </p>
      ) : (
        <ol className="captions-list">
          {rows.map((cue, index) => (
            <li
              key={cue.id}
              data-testid="caption-row"
              aria-current={cue.id === underCursor ? 'true' : undefined}
              className={cue.id === chosen ? 'chosen' : undefined}
            >
              <label onFocus={hold} onBlur={release}>
                <span>Start</span>
                <NumericInput
                  aria-label={`Caption ${index + 1} start`}
                  value={String(cue.start)}
                  undoLabel="Change caption start"
                  onValue={(n) => n !== null && setStart(cue.id, n)}
                />
              </label>
              <label onFocus={hold} onBlur={release}>
                <span>End</span>
                <NumericInput
                  aria-label={`Caption ${index + 1} end`}
                  value={String(cue.end)}
                  undoLabel="Change caption end"
                  onValue={(n) => n !== null && setEnd(cue.id, n)}
                />
              </label>
              <input
                className="caption-text"
                aria-label={`Caption ${index + 1} text`}
                // Remount when the text changes from elsewhere (undo, import).
                key={`${cue.id}/${cue.text}`}
                defaultValue={cue.text}
                placeholder="What is said"
                ref={(element) => {
                  if (element && focusNew.current === cue.id) {
                    focusNew.current = null;
                    element.focus();
                  }
                }}
                onFocus={() => {
                  setChosen(cue.id);
                  setCursor(cue.start);
                  if (player.current) player.current.currentTime = cue.start;
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
                onBlur={(event) => {
                  const text = event.currentTarget.value;
                  if (text !== cue.text) change(cue.id, (each) => ({ ...each, text }));
                }}
              />
              <button
                type="button"
                aria-label={`Delete caption ${index + 1}`}
                onClick={() =>
                  setCaptions(
                    cues.filter((each) => each.id !== cue.id),
                    'Delete caption',
                  )
                }
              >
                Delete
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
