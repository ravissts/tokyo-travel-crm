import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export default function useSaveNavigation() {
  const navigate = useNavigate();
  const { key } = useLocation();
  const activeKey = useRef(null);

  useLayoutEffect(() => {
    activeKey.current = key;
    return () => { activeKey.current = null; };
  }, [key]);

  return (path, message, { showOnListing = false } = {}) => {
    // A save can finish after the user leaves the form.
    if (activeKey.current !== key) return;

    if (!showOnListing) window.alert(message);
    navigate(path, { replace: true, state: showOnListing ? { message } : undefined });
  };
}
