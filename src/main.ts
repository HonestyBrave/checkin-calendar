import './styles.css';
import { startApp } from './ui/app';
import { registerServiceWorker, removeHostBadge } from './pwa';

const root = document.getElementById('app');
if (root) {
  startApp(root);
  registerServiceWorker();
  removeHostBadge();
}
