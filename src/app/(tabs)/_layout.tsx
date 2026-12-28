import { Tabs } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/Icon';
import { Txt } from '../../components/ui';
import { c } from '../../theme';

const tabs: Record<string, [string, IconName]> = { home: ['Home', 'home'], find: ['Find', 'find'], queue: ['Queue', 'queue'], inbox: ['Inbox', 'inbox'], me: ['Me', 'me'] };

export default function TabsLayout() {
  const i = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={({ state, emitter, navigateToTab }) => (
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line, paddingBottom: Math.max(8, i.bottom) }}>
        {state.routes.map((r, n) => {
          const [label, icon] = tabs[r.name] ?? [r.name, 'home'];
          const on = state.index === n;
          return (
            <Pressable key={r.key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', gap: 2 }}
              onPress={() => { const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (!on && !e.defaultPrevented) navigateToTab(r.key); }}>
              <View style={{ width: 48, height: 4, marginBottom: 4, backgroundColor: on ? c.teal : 'transparent' }} />
              <Icon name={icon} color={on ? 'teal' : 'inkSoft'} /><Txt k="tag" color={on ? 'teal' : 'inkSoft'} maxFontSizeMultiplier={1.1}>{label}</Txt>
            </Pressable>
          );
        })}
      </View>
    )}>
      <Tabs.Screen name="home" /><Tabs.Screen name="find" /><Tabs.Screen name="queue" /><Tabs.Screen name="inbox" /><Tabs.Screen name="me" />
    </Tabs>
  );
}
