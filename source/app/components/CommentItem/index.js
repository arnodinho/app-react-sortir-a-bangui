import React from 'react';
import {View, TouchableOpacity} from 'react-native';
import {useTranslation} from 'react-i18next';
import {Images, BaseColor, useTheme} from '@config';
import {Text, Image, StarRating, Icon} from '@components';
import PropTypes from 'prop-types';
import styles from './styles';

export default function CommentItem(props) {
  props = {...CommentItem.defaultProps, ...props};
  const {colors} = useTheme();
  const {t} = useTranslation();
  const cardColor = colors.card;
  const {style, image, name, rate, date, comment, onReport} = props;
  return (
    <View style={[styles.contain, {backgroundColor: cardColor}, style]}>
      <View style={styles.starRow}>
        <View style={styles.contentLeft}>
          <Image source={{uri: image}} style={styles.thumb} />
          <View>
            <Text headline semibold numberOfLines={1}>
              {name}
            </Text>
            <View style={styles.contentRate}>
              <StarRating
                disabled={true}
                starSize={14}
                maxStars={5}
                rating={parseFloat(rate)}
                selectedStar={rating => {}}
                fullStarColor={BaseColor.yellowColor}
              />
            </View>
          </View>
        </View>
        <View style={styles.contentRight}>
          <Text caption2 grayColor numberOfLines={1}>
            {date}
          </Text>
        </View>
      </View>
      <Text body2 grayColor>
        {comment}
      </Text>
      {onReport && (
        <TouchableOpacity
          accessibilityRole="button"
          hitSlop={8}
          style={styles.report}
          onPress={onReport}>
          <Icon name="flag" size={12} color={BaseColor.grayColor} />
          <Text caption1 grayColor style={styles.reportText}>
            {t('report')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

CommentItem.propTypes = {
  style: PropTypes.oneOfType([PropTypes.object, PropTypes.array]),
  image: PropTypes.node.isRequired,
  name: PropTypes.string,
  rate: PropTypes.number,
  date: PropTypes.string,
  comment: PropTypes.string,
  onReport: PropTypes.func,
};

CommentItem.defaultProps = {
  style: {},
  image: Images.profile2,
  name: '',
  rate: 0,
  date: '',
  comment: '',
};
