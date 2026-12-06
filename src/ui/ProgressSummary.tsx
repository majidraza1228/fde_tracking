import { formatAvgConfidence, type ProgressSummary as Summary } from "../topics/store";

export function ProgressSummary({ summary }: { summary: Summary }) {
  return (
    <section className="progress" aria-labelledby="progress-heading">
      <h2 id="progress-heading">Progress</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col">Topics</th>
            <th scope="col">Confident</th>
            <th scope="col">Avg confidence</th>
          </tr>
        </thead>
        <tbody>
          {summary.rows.map((r) => (
            <tr key={r.category}>
              <th scope="row">{r.category}</th>
              <td>{r.total}</td>
              <td>{r.confident}</td>
              <td>{formatAvgConfidence(r.avgConfidence)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="progress-overall">
        {summary.confident} of {summary.total} topics confident ({summary.percentConfident}%)
      </p>
    </section>
  );
}
