function Button({
  text = 'Click Me',
  variant = 'primary',
  disabled = false,
  type = 'button',
  onClick,
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant}`}
      disabled={disabled}
      onClick={onClick}
    >
      {text}
    </button>
  );
}

export default Button;
