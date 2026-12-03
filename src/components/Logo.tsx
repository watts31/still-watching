/** The app's logo: the blue play mark, then "Still" in white and "Watching?" in blue. */
export function Logo() {
  return (
    <span className="logo">
      <img className="logo__icon" src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" width={26} height={26} />
      <span>
        Still <span className="logo__mark">Watching?</span>
      </span>
    </span>
  );
}
