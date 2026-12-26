import { Pressable } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Transactions, Reports, Profile } from '../../assets';
import { fonts } from '../../assets/theme';
import { useTheme } from '../../src/context/ThemeContext';

const TABS = [
  ['index', 'Home', Home],
  ['transactions', 'Transactions', Transactions],
  ['reports', 'Reports', Reports],
  ['settings', 'Profile', Profile],
];

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 12);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarButton: (props) => <Pressable {...props} android_ripple={null} />,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: bottomPad,
          paddingTop: 6,
          height: 58 + bottomPad,
        },
        tabBarLabelStyle: { fontFamily: fonts.semibold },
      }}
    >
      {TABS.map(([name, title, Icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarIcon: ({ color }) => <Icon fill={color} width={24} height={24} /> }}
        />
      ))}
    </Tabs>
  );
}
