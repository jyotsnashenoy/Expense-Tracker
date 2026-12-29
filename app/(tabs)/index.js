import { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Icons from '../../assets';
import { spacing, radius, formatMoney, getCategoryColor, numeric } from '../../assets/theme';
import {
  getMonthTotal,
  getTodayTotal,
  getWeekTotal,
  getBudget,
  getMonthByCategory,
  getRecent,
  getSetting,
} from '../../src/db/queries';
import { useTheme } from '../../src/context/ThemeContext';
import { makeCommonStyles } from '../../src/styles/common';
import ExpenseRow from '../../src/components/ExpenseRow';
import SummaryCard from '../../src/components/SummaryCard';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, isDark, fonts, type } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);
  const [name, setName] = useState('');
  const [total, setTotal] = useState(null);
  const [todayTotal, setTodayTotal] = useState(null);
  const [weekTotal, setWeekTotal] = useState(null);
  const [budget, setBudget] = useState(null);
  const [categories, setCategories] = useState([]);
  const [recent, setRecent] = useState(null);

  useFocusEffect(
    useCallback(() => {
      getSetting(db, 'name').then((n) => setName(n || ''));
      getMonthTotal(db).then(setTotal);
      getTodayTotal(db).then(setTodayTotal);
      getWeekTotal(db).then(setWeekTotal);
      getBudget(db).then(setBudget);
      getMonthByCategory(db).then(setCategories);
      getRecent(db).then(setRecent);
    }, [db])
  );

  const initial = name ? name.trim()[0].toUpperCase() : 'S';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.greeting} numberOfLines={1}>{name ? `Hello, ${name}` : 'Hello'}</Text>
          <Pressable
            style={styles.avatar}
            onPress={() => router.push('/(tabs)/settings')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <Text style={styles.avatarText}>{initial}</Text>
          </Pressable>
        </View>

        <SummaryCard
          total={total}
          todayTotal={todayTotal}
          weekTotal={weekTotal}
          budget={budget}
          onSetBudget={() => router.push('/(tabs)/settings')}
        />

        {categories.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Spending by category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
              {categories.map((c) => {
                const Icon = Icons[c.icon] || Icons.Others;
                const catColor = getCategoryColor(c.color, isDark);
                return (
                  <Pressable
                    key={c.id}
                    onPress={() =>
                      router.push({
                        pathname: '/(tabs)/transactions',
                        params: { categoryId: String(c.id), categoryName: c.name },
                      })
                    }
                    style={({ pressed }) => [styles.catCard, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Filter by ${c.name}`}
                  >
                    <View style={[styles.catBadge, { backgroundColor: `${catColor}${isDark ? '29' : '20'}` }]}>
                      <Icon fill={catColor} width={22} height={22} />
                    </View>
                    <Text style={styles.catName} numberOfLines={2}>{c.name}</Text>
                    <Text style={styles.catAmount}>{formatMoney(c.total)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.recentHeader}>
            <Text style={styles.sectionTitle}>Recent transactions</Text>
            <Pressable
              onPress={() => router.push('/(tabs)/transactions')}
              style={styles.seeAllBtn}
              accessibilityRole="button"
              accessibilityLabel="See all transactions"
            >
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          {recent === null ? null : recent.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.muted}>No expenses yet. Tap + to add one.</Text>
            </View>
          ) : (
            <View style={styles.recentCard}>
              {recent.map((item, idx) => (
                <View key={item.id} style={idx > 0 && styles.divider}>
                  <ExpenseRow item={item} showDate inCard />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <Pressable
        style={styles.fab}
        onPress={() => router.push('/add')}
        accessibilityRole="button"
        accessibilityLabel="Add expense"
      >
        <Icons.Plus fill={colors.fabIcon} width={28} height={28} />
      </Pressable>
    </SafeAreaView>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    ...makeCommonStyles(colors),
    content: {
      padding: spacing.md,
      paddingBottom: 96,
      gap: spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    greeting: {
      flex: 1,
      ...fonts.bold,
      fontSize: type.heading,
      color: colors.textPrimary,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.fill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    muted: {
      ...fonts.regular,
      color: colors.textSecondary,
      fontSize: type.sm,
    },
    section: {
      gap: spacing.sm,
    },
    sectionTitle: {
      ...fonts.semibold,
      fontSize: type.title,
      color: colors.textPrimary,
    },
    catScroll: {
      gap: spacing.sm,
    },
    catCard: {
      width: 112,
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      padding: spacing.md,
      gap: spacing.xs,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pressed: {
      opacity: 0.85,
    },
    catBadge: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    catName: {
      ...fonts.regular,
      fontSize: type.sm,
      color: colors.textSecondary,
      minHeight: 36,
    },
    catAmount: {
      ...fonts.bold,
      fontSize: type.body,
      color: colors.textPrimary,
      ...numeric,
    },
    recentHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    seeAllBtn: {
      minHeight: 48,
      justifyContent: 'center',
      paddingLeft: spacing.md,
    },
    seeAll: {
      ...fonts.semibold,
      fontSize: type.sm,
      color: colors.textSecondary,
    },
    recentCard: {
      backgroundColor: colors.surface,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
  });
