import { useRef, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  photo: { uri: string; width: number; height: number };
  onClose: () => void;
};

function touchPosition(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  if (!a) return null;
  return {
    x: b ? (a.pageX + b.pageX) / 2 : a.pageX,
    y: b ? (a.pageY + b.pageY) / 2 : a.pageY,
    distance: b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0,
  };
}

export function PhotoPreview({ photo, onClose }: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const previous = useRef<ReturnType<typeof touchPosition>>(null);
  const ratio = photo.width && photo.height ? photo.width / photo.height : 1;
  const width = Math.min(size.width, size.height * ratio);
  const height = width / ratio;

  function zoom(factor: number, dx = 0, dy = 0) {
    setView(current => {
      const scale = Math.max(1, Math.min(5, current.scale * factor));
      const limitX = Math.max(0, (width * scale - size.width) / 2);
      const limitY = Math.max(0, (height * scale - size.height) / 2);
      return {
        scale,
        x: Math.max(-limitX, Math.min(limitX, current.x * scale / current.scale + dx)),
        y: Math.max(-limitY, Math.min(limitY, current.y * scale / current.scale + dy)),
      };
    });
  }

  function move(event: GestureResponderEvent) {
    const last = previous.current;
    const next = touchPosition(event);
    previous.current = next;
    if (!last || !next || Boolean(last.distance) !== Boolean(next.distance)) return;
    zoom(last.distance ? next.distance / last.distance : 1, next.x - last.x, next.y - last.y);
  }

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={s.screen}>
        <View style={s.bar}>
          <Pressable accessibilityRole="button" onPress={onClose} style={s.action}>
            <Text style={s.label}>Đóng</Text>
          </Pressable>
        </View>
        <View style={s.viewport}
          onLayout={({ nativeEvent: { layout } }) => {
            setSize({ width: layout.width, height: layout.height });
            setView({ scale: 1, x: 0, y: 0 });
          }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={event => { previous.current = touchPosition(event); }}
          onResponderMove={move}>
          <Image source={{ uri: photo.uri }} resizeMode="contain" style={{
            width: '100%', height: '100%',
            transform: [{ translateX: view.x }, { translateY: view.y }, { scale: view.scale }],
          }} />
        </View>
        <View style={s.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Thu nhỏ" onPress={() => zoom(1 / 1.5)} style={s.control}>
            <Text style={s.symbol}>−</Text>
          </Pressable>
          <Text style={s.label}>{Math.round(view.scale * 100)}%</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Phóng to" onPress={() => zoom(1.5)} style={s.control}>
            <Text style={s.symbol}>+</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#101718' },
  bar: { alignItems: 'flex-end' },
  action: { paddingHorizontal: 18, paddingVertical: 12, margin: 10, borderRadius: 12, borderWidth: 1, borderColor: '#FFFFFF', backgroundColor: '#324043' },
  label: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  viewport: { flex: 1, overflow: 'hidden' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, padding: 16 },
  control: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#324043', alignItems: 'center', justifyContent: 'center' },
  symbol: { color: '#FFFFFF', fontSize: 26 },
});
