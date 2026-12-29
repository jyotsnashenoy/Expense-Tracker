import { useMemo, useState } from 'react';
import { View, Text, Pressable, Image, Modal, StyleSheet } from 'react-native';
import * as Icons from '../../assets';
import { spacing, radius, formatMoney, getCategoryColor, numeric } from '../../assets/theme';
import { toDay } from '../db/queries';
import { useTheme } from '../context/ThemeContext';

const formatDate = (dateStr) => {
  const today = toDay();
  if (dateStr === today) return 'Today';
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (dateStr === toDay(yest)) return 'Yesterday';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export default function ExpenseRow({ item, onPress, onLongPress, showDate = false, inCard = false }) {
  const { colors, isDark, fonts, type } = useTheme();
  const styles = useMemo(() => makeStyles(colors, fonts, type), [colors, fonts, type]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const Icon = Icons[item.icon] || Icons.Others;
  const catColor = getCategoryColor(item.color, isDark);

  const hasNote = Boolean(item.note && item.note.trim());
  const title = hasNote ? item.note.trim() : item.name;
  const datePart = showDate ? formatDate(item.date) : null;
  const subtitle = hasNote
    ? datePart ? `${item.name} · ${datePart}` : item.name
    : datePart;

  return (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.row,
          !inCard && styles.cardRow,
          pressed && (onPress || onLongPress) && styles.pressed,
        ]}
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityRole={onPress || onLongPress ? 'button' : 'text'}
        accessibilityLabel={[
          hasNote ? item.note.trim() : null,
          item.name,
          formatMoney(item.amount),
          formatDate(item.date),
        ]
          .filter(Boolean)
          .join(', ')}
      >
        <View style={[styles.iconBadge, { backgroundColor: `${catColor}${isDark ? '29' : '20'}` }]}>
          <Icon fill={catColor} width={22} height={22} />
        </View>
        <View style={styles.grow}>
          <Text style={styles.name} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.muted} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        {item.photo_uri ? (
          <Pressable
            onPress={() => setViewerOpen(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="View receipt photo"
          >
            <Image source={{ uri: item.photo_uri }} style={styles.thumb} />
          </Pressable>
        ) : null}
        <Text style={styles.amount}>{formatMoney(item.amount)}</Text>
      </Pressable>
      {item.photo_uri ? (
        <Modal visible={viewerOpen} transparent animationType="fade" onRequestClose={() => setViewerOpen(false)}>
          <View style={styles.modal}>
            <Pressable
              style={styles.close}
              onPress={() => setViewerOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close photo"
            >
              <Icons.Close fill="#FFFFFF" width={24} height={24} />
            </Pressable>
            <Image source={{ uri: item.photo_uri }} style={styles.fullImage} resizeMode="contain" />
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const makeStyles = (colors, fonts, type) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      backgroundColor: colors.surface,
    },
    cardRow: {
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pressed: {
      backgroundColor: colors.pressed,
    },
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    grow: {
      flex: 1,
    },
    name: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.textPrimary,
    },
    muted: {
      ...fonts.regular,
      color: colors.textSecondary,
      fontSize: type.sm,
    },
    thumb: {
      width: 36,
      height: 36,
      borderRadius: 8,
    },
    amount: {
      ...fonts.semibold,
      fontSize: type.body,
      color: colors.expense,
      textAlign: 'right',
      ...numeric,
    },
    modal: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.9)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    close: {
      position: 'absolute',
      top: 48,
      right: 20,
      zIndex: 1,
      minWidth: 48,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fullImage: {
      width: '100%',
      height: '80%',
    },
  });
