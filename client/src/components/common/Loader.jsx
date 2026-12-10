import './Loader.css';

export function Loader({ text = 'Loading...', fullScreen = false }) {
  return (
    <div className={`loader-wrap ${fullScreen ? 'loader-fullscreen' : ''}`}>
      <div className="loader-spinner" />
      {text && <span className="loader-text">{text}</span>}
    </div>
  );
}

export default Loader;
