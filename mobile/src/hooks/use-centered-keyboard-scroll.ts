import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  UIManager,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type TextInputFocusEvent,
} from 'react-native';

/** Center the active field inside the part of a form visible above the keyboard. */
export function useCenteredKeyboardScroll() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const focusedInput = useRef<number | null>(null);
  const keyboardTop = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [keyboardSpacerHeight, setKeyboardSpacerHeight] = useState(0);

  const centerFocusedInput = useCallback(() => {
    const input = focusedInput.current;
    const top = keyboardTop.current;
    if (input == null || top == null) return;

    scrollRef.current?.measureInWindow((_x, scrollTop, _width, scrollHeight) => {
      const visibleHeight = Math.min(scrollTop + scrollHeight, top) - scrollTop;
      if (visibleHeight <= 0) return;
      setKeyboardSpacerHeight(visibleHeight / 2);

      // Allow the spacer to render before scrolling the last field.
      timer.current = setTimeout(() => {
        UIManager.measureInWindow(input, (_inputX, inputTop, _inputWidth, inputHeight) => {
          if (focusedInput.current !== input) return;
          const distance = inputTop + inputHeight / 2 - (scrollTop + visibleHeight / 2);
          if (Math.abs(distance) > 12) {
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollY.current + distance),
              animated: true,
            });
          }
        });
      }, 40);
    });
  }, []);

  const scheduleCenter = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(centerFocusedInput, 120);
  }, [centerFocusedInput]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      scheduleCenter();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      focusedInput.current = null;
      setKeyboardSpacerHeight(0);
      if (timer.current) clearTimeout(timer.current);
    });

    return () => {
      show.remove();
      hide.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [scheduleCenter]);

  function onInputFocus(event: TextInputFocusEvent) {
    if (Platform.OS !== 'android') return;
    focusedInput.current = event.nativeEvent.target;
    if (keyboardTop.current != null) scheduleCenter();
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    scrollY.current = event.nativeEvent.contentOffset.y;
  }

  return { scrollRef, onInputFocus, onScroll, keyboardSpacerHeight };
}
