// The starting point of the React app: it puts <App /> on the page inside two "providers".
// - <Provider> gives every component access to the Redux store (the cart).
// - <AuthProvider> gives every component access to the logged-in user.
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { store } from './redux/store';
import { AuthProvider } from './context/AuthContext';
import './styles/global.css';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <Provider store={store}>
    <AuthProvider>
      <App />
    </AuthProvider>
  </Provider>,
);
