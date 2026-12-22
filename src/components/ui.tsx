import { Link } from 'react-router-dom';
import { useAuth } from '../auth';

export function GoogleButton({ label = 'Sign in with Google' }: { label?: string }) {
  const { signIn } = useAuth();
  return (
    <button className="btn btn-google" onClick={signIn}>
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      <span>{label}</span>
    </button>
  );
}

export function Avatar({ name, photo, size = 28 }: { name: string; photo: string | null; size?: number }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  return photo ? (
    <img
      className="avatar"
      src={photo}
      alt={name}
      title={name}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span className="avatar avatar-fallback" title={name} style={{ width: size, height: size }}>
      {initial}
    </span>
  );
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="lfmf home">
      lfmf
    </Link>
  );
}

export function Header() {
  const { user, signOut } = useAuth();
  return (
    <header className="topbar">
      <Logo />
      {user && (
        <div className="topbar-user">
          <Avatar name={user.displayName ?? 'You'} photo={user.photoURL} />
          <button className="link-btn" onClick={signOut}>
            sign out
          </button>
        </div>
      )}
    </header>
  );
}

export function Loading({ text = 'loading' }: { text?: string }) {
  return (
    <div className="loading">
      <span className="loading-dots">{text}</span>
    </div>
  );
}

export function Stars() {
  return <div className="stars" aria-hidden="true" />;
}
