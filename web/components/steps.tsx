
const STEPS = [
  ["01", "Drawn", "Jurors are picked at random. A bigger stake means a better chance."],
  ["02", "Commit", "Each juror locks in a sealed vote. Nobody can see or copy it."],
  ["03", "Reveal", "Votes are opened and checked against the seal. The majority decides."],
  ["04", "Settled", "The majority earns GNOT. Others lose part of their stake. Anyone can appeal."],
];

export function Steps() {
  return (
    <div className="grid four">
      {STEPS.map(([n, title, body]) => (
        <div key={n} className="card step">
          <span className="mono step-number">{n}</span>
          <span className="step-title">{title}</span>
          <span className="small muted">{body}</span>
        </div>
      ))}
    </div>
  );
}
