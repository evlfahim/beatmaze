import './style.css';
import { initApp } from './ui/app';

const root = document.querySelector<HTMLDivElement>('#app');
if (root) initApp({ root });
