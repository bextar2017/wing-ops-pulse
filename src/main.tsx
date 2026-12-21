import { createRoot } from 'react-dom/client';
import App, { type Saved } from './App';
import './index.css';

const root = createRoot(document.getElementById('root')!);
const start = (data: Saved = {}) => root.render(<App initial={data ?? {}} />);
const hot = (window as any).claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
