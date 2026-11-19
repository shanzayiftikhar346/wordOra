// Small layout pieces. They only arrange things; they have no logic.

// One tab's content. The "key" on it (set in Ribbon.jsx) replays the fade-in when you switch tabs.
export function RibbonPanel({ children }) {
  return <div className="wo-panel" role="tabpanel">{children}</div>;
}

// A group with its title centered underneath, and a thin line on its right side.
export function RibbonGroup({ title, children }) {
  return (
    <div className="wo-group" role="group" aria-label={title}>
      <div className="wo-group-body">{children}</div>
      <div className="wo-group-title">{title}</div>
    </div>
  );
}

// Controls side by side
export function RibbonRow({ children }) {
  return <div className="wo-row">{children}</div>;
}

// Controls stacked vertically
export function RibbonCol({ children }) {
  return <div className="wo-col">{children}</div>;
}