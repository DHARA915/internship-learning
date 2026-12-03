// import { useState } from 'react'
// import heroImg from './assets/hero.png'
// import reactLogo from './assets/react.svg'
// import viteLogo from './assets/vite.svg'
// import './App.css'

// function App() {
//   const [count, setCount] = useState(0)

//   return (
//     <>
//       <section id="center">
//         <div className="hero">
//           <img src={heroImg} className="base" width="170" height="179" alt="" />
//           <img src={reactLogo} className="framework" alt="React logo" />
//           <img src={viteLogo} className="vite" alt="Vite logo" />
//         </div>
//         <div>
//           <h1>Get started</h1>
//           <p>
//             Edit <code>src/App.jsx</code> and save to test <code>HMR</code>
//           </p>
//         </div>
//         <button
//           type="button"
//           className="counter"
//           onClick={() => setCount((count) => count + 1)}
//         >
//           Count is {count}
//         </button>
//       </section>

//       <div className="ticks"></div>

//       <section id="next-steps">
//         <div id="docs">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#documentation-icon"></use>
//           </svg>
//           <h2>Documentation</h2>
//           <p>Your questions, answered</p>
//           <ul>
//             <li>
//               <a href="https://vite.dev/" target="_blank">
//                 <img className="logo" src={viteLogo} alt="" />
//                 Explore Vite
//               </a>
//             </li>
//             <li>
//               <a href="https://react.dev/" target="_blank">
//                 <img className="button-icon" src={reactLogo} alt="" />
//                 Learn more
//               </a>
//             </li>
//           </ul>
//         </div>
//         <div id="social">
//           <svg className="icon" role="presentation" aria-hidden="true">
//             <use href="/icons.svg#social-icon"></use>
//           </svg>
//           <h2>Connect with us</h2>
//           <p>Join the Vite community</p>
//           <ul>
//             <li>
//               <a href="https://github.com/vitejs/vite" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#github-icon"></use>
//                 </svg>
//                 GitHub
//               </a>
//             </li>
//             <li>
//               <a href="https://chat.vite.dev/" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#discord-icon"></use>
//                 </svg>
//                 Discord
//               </a>
//             </li>
//             <li>
//               <a href="https://x.com/vite_js" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#x-icon"></use>
//                 </svg>
//                 X.com
//               </a>
//             </li>
//             <li>
//               <a href="https://bsky.app/profile/vite.dev" target="_blank">
//                 <svg
//                   className="button-icon"
//                   role="presentation"
//                   aria-hidden="true"
//                 >
//                   <use href="/icons.svg#bluesky-icon"></use>
//                 </svg>
//                 Bluesky
//               </a>
//             </li>
//           </ul>
//         </div>
//       </section>

//       <div className="ticks"></div>
//       <section id="spacer"></section>
//     </>
//   )
// }

// export default App

// ================================================================================================================================

// For Login Test
// import { useState } from 'react';
// import LoginForm from './features/auth/components/LoginForm.jsx';

// function App() {
//   const [message, setMessage] = useState('');
//   const [error, setError] = useState('');

//   const handleLogin = ({ email, password }) => {
//     setMessage('');
//     setError('');

//     if (
//       email === 'test@example.com' &&
//       password === 'Password123'
//     ) {
//       setMessage('Login successful!');
//     } else {
//       setError('Invalid email or password');
//     }
//   };

//   return (
//     <main>
//       <LoginForm onSubmit={handleLogin} />

//       {message && <p role="status">{message}</p>}
//       {error && <p role="alert">{error}</p>}
//     </main>
//   );
// }

// export default App;

// =========================================================================================================================

// For Registration Test
// import { useState } from 'react';
// import LoginForm from './features/auth/components/LoginForm.jsx';
// import RegisterForm from './features/auth/components/RegisterForm.jsx';

// function App() {
//   const [activeForm, setActiveForm] = useState('login');
//   const [message, setMessage] = useState('');

//   const handleLogin = ({ email, password }) => {
//     setMessage('');

//     if (
//       email === 'test@example.com' &&
//       password === 'Password123'
//     ) {
//       setMessage('Login successful!');
//     } else {
//       setMessage('Invalid email or password');
//     }
//   };

//   const handleRegister = ({ name, email, password }) => {
//     setMessage(`Registration successful for ${name}!`);
//   };

//   return (
//     <main>
//       <button onClick={() => {
//         setActiveForm('login');
//         setMessage('');
//       }}>
//         Go to Login
//       </button>

//       <button onClick={() => {
//         setActiveForm('register');
//         setMessage('');
//       }}>
//         Go to Register
//       </button>

//       {activeForm === 'login' ? (
//         <LoginForm onSubmit={handleLogin} />
//       ) : (
//         <RegisterForm onSubmit={handleRegister} />
//       )}

//       {message && <p role="status">{message}</p>}
//     </main>
//   );
// }

// export default App;

// ============================================================================================================

import { useState } from 'react';
import LoginForm from './features/auth/components/LoginForm.jsx';
import RegisterForm from './features/auth/components/RegisterForm.jsx';
import ProductManager from './features/products/ProductManager.jsx';

function App() {
  const [activePage, setActivePage] = useState('login');
  const [message, setMessage] = useState('');

  const handleLogin = ({ email, password }) => {
    setMessage(
      email === 'test@example.com' && password === 'Password123'
        ? 'Login successful!'
        : 'Invalid email or password'
    );
  };

  const handleRegister = ({ name }) => {
    setMessage(`Registration successful for ${name}!`);
  };

  return (
    <main>
      <nav>
        <button onClick={() => {
          setActivePage('login');
          setMessage('');
        }}>
          Go to Login
        </button>

        <button onClick={() => {
          setActivePage('register');
          setMessage('');
        }}>
          Go to Register
        </button>

        <button onClick={() => {
          setActivePage('products');
          setMessage('');
        }}>
          Go to Products
        </button>
      </nav>

      {activePage === 'login' && (
        <LoginForm onSubmit={handleLogin} />
      )}

      {activePage === 'register' && (
        <RegisterForm onSubmit={handleRegister} />
      )}

      {activePage === 'products' && <ProductManager />}

      {message && <p role="status">{message}</p>}
    </main>
  );
}

export default App;


