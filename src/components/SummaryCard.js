import { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { spacing, radius, formatMoney, numeric } from '../../assets/theme';
import { useTheme } from '../context/ThemeContext';

export default function SummaryCard({ total, todayTotal, weekTotal, budget, onSetBudget }) {
  const { colors, fonts, type } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);

  const safeTotal = total ?? 0;
  const safeBudget = budget ?? 0;
  const ratio = safeBudget > 0 ? safeTotal / safeBudget : 0;
  const pct = Math.round(ratio * 100);
  const barPct = Math.min(ratio * 100, 100);
  const over = safeBudget > 0 && safeTotal > safeBudget;
  const remaining = safeBudget - safeTotal;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - now.getDate() + 1;
  const perDay = remaining > 0 ? Math.floor(remaining / daysLeft) : 0;
  const barColor = over ? colors.expense : ratio >= 0.8 ? colors.warning : colors.progressFill;

  return (
    <View style={styles.heroCard}>
      <View style={styles.cardTop}>
        <Text style={styles.heroMuted}>Spent this month</Text>
        {safeBudget > 0 && (
          <Text style={[styles.heroMuted, numeric]}>
            {pct}% of {formatMoney(safeBudget)}
          </Text>
        )}
      </View>
      <Text style={styles.heroTotal}>{total === null ? '—' : formatMoney(total)}</Text>
      {budget === null ? null : safeBudget > 0 ? (
        <View style={styles.budgetWrap}>
          <View style={styles.barBg}>
            <View style={[styles.barFill, { width: `${barPct}%`, backgroundColor: barColor }]} />
          </View>
          <Text style={[styles.heroMuted, numeric, over && { color: '#FCA5A5', opacity: 1 }]}>
            {over
              ? `${formatMoney(safeTotal - safeBudget)} over budget`
              : remaining > 0
              ? ratio >= 0.8
                ? `Close to budget · ${formatMoney(remaining)} left · ${formatMoney(perDay)}/day`
                : `${formatMoney(remaining)} left · ${formatMoney(perDay)}/day`
              : `${formatMoney(0)} left`}
          </Text>
        </View>
      ) : (
        <Pressable onPress={onSetBudget} style={styles.budgetPrompt} accessibilityRole="button" accessibilityLabel="Set monthly budget">
          <Text style={styles.heroMuted}>No budget set · Tap to set</Text>
        </Pressable>
      )}
      <View style={styles.heroDivider} />
      <View style={styles.statsRow}>
        <View style={styles.statCol}>
          <Text style={styles.heroMuted}>Today</Text>
          <Text style={styles.heroStat}>{todayTotal === null ? '—' : formatMoney(todayTotal)}</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={styles.heroMuted}>This week</Text>
          <Text style={styles.heroStat}>{weekTotal === null ? '—' : formatMoney(weekTotal)}</Text>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    heroCard: {
      backgroundColor: colors.summaryCard,
      borderRadius: radius.card,
      padding: spacing.md,
      gap: spacing.xs,
      borderWidth: 1,
      borderColor: colors.summaryBorder,
    },
    cardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    heroTotal: {
      ...fonts.bold,
      fontSize: type.hero,
      color: '#FFFFFF',
      ...numeric,
    },
    heroMuted: {
      ...fonts.regular,
      color: 'rgba(255,255,255,0.72)',
      fontSize: type.sm,
    },
    budgetWrap: {
      marginTop: spacing.xs,
      gap: spacing.xs,
    },
    budgetPrompt: {
      minHeight: 48,
      justifyContent: 'center',
    },
    barBg: {
      height: 6,
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 3,
    },
    heroDivider: {
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.15)',
      marginVertical: spacing.xs,
    },
    statsRow: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    statCol: {
      flex: 1,
      gap: 2,
    },
    heroStat: {
      ...fonts.bold,
      fontSize: type.stat,
      color: '#FFFFFF',
      ...numeric,
    },
  });
