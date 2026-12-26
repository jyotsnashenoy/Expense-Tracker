import { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Icons from '../../assets';
import { fonts, spacing, radius, formatMoney, getCategoryColor } from '../../assets/theme';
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
import ExpenseRow from '../../src/components/ExpenseRow';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const [name, setName] = useState('');
  const [total, setTotal] = useState(0);
  const [todayTotal, setTodayTotal] = useState(0);
  const [weekTotal, setWeekTotal] = useState(0);
  const [budget, setBudget] = useState(0);
  const [categories, setCategories] = useState([]);
  const [recent, setRecent] = useState([]);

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

  const ratio = budget > 0 ? total / budget : 0;
  const pct = Math.round(ratio * 100);
  const barPct = Math.min(ratio * 100, 100);
  const over = budget > 0 && total > budget;
  const barColor = over ? colors.expense : ratio >= 0.8 ? colors.warning : colors.progressFill;
  const initial = name ? name.trim()[0].toUpperCase() : 'S';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.greeting}>{name ? `Hello, ${name}` : 'Hello'}</Text>
          <Pressable style={styles.avatar} onPress={() => router.push('/(tabs)/settings')}>
            <Text style={styles.avatarText}>{initial}</Text>
          </Pressable>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.cardTop}>
            <Text style={styles.heroMuted}>Spent this month</Text>
            {budget > 0 && <Text style={styles.heroMuted}>{pct}% of {formatMoney(budget)}</Text>}
          </View>
          <Text style={styles.heroTotal}>{formatMoney(total)}</Text>
          {budget > 0 ? (
            <View style={styles.budgetWrap}>
              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${barPct}%`, backgroundColor: barColor }]} />
              </View>
              <Text style={[styles.heroMuted, over && { color: colors.expense, opacity: 1 }]}>
                {over ? `${formatMoney(total - budget)} over budget` : `${formatMoney(budget - total)} left`}
              </Text>
            </View>
          ) : (
            <Pressable onPress={() => router.push('/(tabs)/settings')}>
              <Text style={styles.heroMuted}>No budget set · Tap to set</Text>
            </Pressable>
          )}
          <View style={styles.heroDivider} />
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={styles.heroMuted}>Today</Text>
              <Text style={styles.heroStat}>{formatMoney(todayTotal)}</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.heroMuted}>This week</Text>
              <Text style={styles.heroStat}>{formatMoney(weekTotal)}</Text>
            </View>
          </View>
        </View>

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
                    style={styles.catCard}
                  >
                    <View style={[styles.catBadge, { backgroundColor: `${catColor}${isDark ? '29' : '20'}` }]}>
                      <Icon fill={catColor} width={22} height={22} />
                    </View>
                    <Text style={styles.catName} numberOfLines={1}>{c.name}</Text>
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
            <Pressable onPress={() => router.push('/(tabs)/transactions')}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          {recent.length === 0 ? (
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

      <Pressable style={styles.fab} onPress={() => router.push('/add')} accessibilityLabel="Add expense">
        <Icons.Plus fill={colors.fabIcon} width={28} height={28} />
      </Pressable>
    </SafeAreaView>
  );
}

const makeStyles = (colors, isDark) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.md, paddingBottom: 96, gap: spacing.md },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    greeting: { fontFamily: fonts.bold, fontSize: 22, color: colors.textPrimary },
    avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: fonts.semibold, color: colors.textPrimary },
    heroCard: {
      backgroundColor: colors.summaryCard,
      borderRadius: radius.card,
      padding: spacing.md,
      gap: spacing.xs,
      borderWidth: 1,
      borderColor: colors.summaryBorder,
    },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    heroTotal: { fontFamily: fonts.bold, fontSize: 32, color: '#FFFFFF' },
    heroMuted: { fontFamily: fonts.regular, color: 'rgba(255,255,255,0.72)', fontSize: 13 },
    heroDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.15)', marginVertical: spacing.xs },
    statsRow: { flexDirection: 'row', gap: spacing.md },
    statCol: { flex: 1, gap: 2 },
    heroStat: { fontFamily: fonts.bold, fontSize: 18, color: '#FFFFFF' },
    budgetWrap: { marginTop: spacing.xs, gap: spacing.xs },
    barBg: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 3 },
    muted: { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 13 },
    section: { gap: spacing.sm },
    sectionTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.textPrimary },
    catScroll: { gap: spacing.sm },
    catCard: { width: 112, backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.md, gap: spacing.xs, borderWidth: 1, borderColor: colors.border },
    catBadge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
    catName: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
    catAmount: { fontFamily: fonts.bold, fontSize: 15, color: colors.textPrimary },
    recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    seeAll: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary },
    recentCard: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
    emptyCard: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.md },
    divider: { borderTopWidth: 1, borderTopColor: colors.border },
    fab: { position: 'absolute', right: spacing.lg, bottom: spacing.lg, width: 56, height: 56, borderRadius: radius.button, backgroundColor: colors.fabBg, alignItems: 'center', justifyContent: 'center' },
  });
