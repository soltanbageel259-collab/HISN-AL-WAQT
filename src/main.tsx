import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import './styles/mobile.css';
import './styles/responsive-devices.css';

registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<App />);
