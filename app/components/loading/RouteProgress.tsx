import * as React from "react";
import { useNavigation } from "react-router";
import { useIsFetching } from "@tanstack/react-query";
import { useMotion } from "~/components/motion/MotionProvider";

export function RouteProgress() {
  const navigation = useNavigation();
  const fetchingCount = useIsFetching();
  const { reducedMotion } = useMotion();

  const isActive = navigation.state !== "idle" || fetchingCount > 0;
  const [visible, setVisible] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const hideTimerRef = React.useRef<number | null>(null);
  const stepTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }

    if (isActive) {
      setVisible(true);
      setProgress((prev) => (prev > 0.15 && prev < 0.9 ? prev : 0.18));

      if (!reducedMotion) {
        stepTimerRef.current = window.setInterval(() => {
          setProgress((prev) => {
            if (prev >= 0.88) return prev;
            const delta = Math.max(0.02, (0.9 - prev) * 0.18);
            return Math.min(0.88, prev + delta);
          });
        }, 240);
      } else {
        setProgress(0.65);
      }
    } else if (visible) {
      setProgress(1);
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
    }

    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      if (stepTimerRef.current !== null) {
        window.clearInterval(stepTimerRef.current);
      }
    };
  }, [isActive, reducedMotion, visible]);

  return (
    <div
      aria-hidden="true"
      data-testid="route-progress"
      data-active={isActive ? "true" : "false"}
      className="xrinema-route-progress"
    >
      <div
        className="xrinema-route-progress__bar"
        style={{
          transform: `scaleX(${visible ? progress : 0})`,
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  );
}
