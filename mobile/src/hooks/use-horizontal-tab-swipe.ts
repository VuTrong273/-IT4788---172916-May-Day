import { useCallback, useMemo, useState } from 'react';
import { Animated, PanResponder } from 'react-native';

export function useHorizontalTabSwipe<T>(tabs: readonly T[], active: T, onChange: (tab: T) => void, enabled = true, width = 360, canStart: () => boolean = () => true) {
  const [offset] = useState(() => new Animated.Value(0));
  const reset = useCallback(() => Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start(), [offset]);
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => {
      return enabled && tabs.length > 1 && canStart() && Math.abs(gesture.dx) > 14 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.6;
    },
    onPanResponderMove: (_, gesture) => {
      offset.setValue(Math.max(-width * 0.45, Math.min(width * 0.45, gesture.dx)));
    },
    onPanResponderRelease: (_, gesture) => {
      if (!enabled || Math.abs(gesture.dx) < Math.min(80, width * 0.2) || Math.abs(gesture.dx) < Math.abs(gesture.dy) * 1.5) {
        reset();
        return;
      }
      const next = tabs[(tabs.indexOf(active) + (gesture.dx < 0 ? 1 : -1) + tabs.length) % tabs.length];
      if (next === undefined) { reset(); return; }
      Animated.timing(offset, { toValue: gesture.dx < 0 ? -width : width, duration: 140, useNativeDriver: true }).start(({ finished }) => {
        if (!finished) { reset(); return; }
        offset.setValue(gesture.dx < 0 ? width : -width);
        onChange(next);
        requestAnimationFrame(() => {
          Animated.timing(offset, { toValue: 0, duration: 180, useNativeDriver: true }).start();
        });
      });
    },
    onPanResponderTerminate: reset,
  }), [tabs, active, onChange, enabled, width, offset, reset, canStart]);

  return { panHandlers: responder.panHandlers, animatedStyle: { transform: [{ translateX: offset }] } };
}
