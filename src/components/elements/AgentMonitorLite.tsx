import '@orvain/tokens/css';
import { AgentMonitorLite, type AgentMonitorLiteStep } from '@orvain/react';

// The Release agent's run so far, in the order the steps ran. The card shows the newest three.
const steps: AgentMonitorLiteStep[] = [
  { key: 'compare', app: 'github', title: 'Compared 38 commits since v3.1', meta: 'orvain/web-app · 38 commits, 6 authors', time: '6.2s' },
  { key: 'issues', app: 'linear', title: 'Collected 14 closed issues', meta: 'Cycle 32 · 14 issues', time: '4.1s' },
  { key: 'notes', app: 'notion', title: 'Drafted the release notes', meta: 'Releases / v3.2.0 · 412 words', time: '11.4s' },
  { key: 'post', app: 'slack', title: 'Posting the notes to #releases', meta: 'Slack · #releases', status: 'running' },
];

export function AgentMonitorLiteExample() {
  return (
    <div style={{ width: 560, maxWidth: '100%' }}>
      <AgentMonitorLite title="Release agent" subtitle="web-app v3.2" elapsed={42} spent={0.018} steps={steps} totalSteps={6} />
    </div>
  );
}

export default AgentMonitorLiteExample;
