import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  ScrollView,
  Animated,
  TouchableOpacity,
  FlatList,
  Dimensions,
  Alert,
  useWindowDimensions,
} from 'react-native';
import {
  Placeholder,
  PlaceholderLine,
  Loader,
  Progressive,
  PlaceholderMedia,
} from 'rn-placeholder';
import {
  Image,
  Text,
  Icon,
  Card,
  SafeAreaView,
  ListItem,
  PaginationDots,
  EventCard,
} from '@components';
import {BaseStyle, BaseColor, useTheme} from '@config';
import * as Utils from '@utils';
import styles from './styles';
import PagerView from 'react-native-pager-view';
import {useSelector, useDispatch} from 'react-redux';
import {homeSelect, settingSelect, userSelect, blockedIdsSelect} from '@selectors';
import {wishListActions, eventActions} from '@actions';
import {useTranslation} from 'react-i18next';
import {FilterModel} from '@models';
import {trackAddPlaceClick, trackAddPlaceLoginPrompt} from '@services/analytics';

const TABLET_MIN_WIDTH = 600;

export default function Home({navigation}) {
  const deltaY = useRef(new Animated.Value(0)).current;
  const {colors} = useTheme();
  const {t} = useTranslation();
  const dispatch = useDispatch();
  const setting = useSelector(settingSelect);
  const home = useSelector(homeSelect);
  const user = useSelector(userSelect);
  const [heightHeader, setHeightHeader] = useState(Utils.heightHeader());
  const {width: windowWidth, height: windowHeight} = useWindowDimensions();
  // Phones: fixed height. Tablets: follow the width, or the banner (a logo)
  // would be cropped at the top and bottom; capped for landscape.
  const heightImageBanner =
    windowWidth >= TABLET_MIN_WIDTH && windowHeight >= TABLET_MIN_WIDTH
      ? Math.min(windowWidth * 0.45, windowHeight * 0.5)
      : Utils.scaleWithPixel(180);
  // Scroll distance over which the banner collapses into the header.
  const collapseDistance = (heightImageBanner * 110) / 180;
  const marginTopBanner = heightImageBanner - heightHeader + 10;
  const bannerPagerRef = useRef(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [allEvents, setEvents] = useState(null);
  const blockedIds = useSelector(blockedIdsSelect);
  const events =
    allEvents?.filter(item => !blockedIds.includes(item.authorId)) ?? null;

  // Next events for the Agenda section (cached first page: may arrive twice).
  useEffect(() => {
    dispatch(
      eventActions.onLoadEvents({page: 1, per_page: 6}, res =>
        setEvents(res.success ? res.list : []),
      ),
    );
  }, [dispatch]);

  useEffect(() => {
    const count = home.sliders?.length ?? 0;
    if (count < 2) {
      return;
    }
    const timer = setInterval(() => {
      const next = (bannerIndex + 1) % count;
      bannerPagerRef.current?.setPage(next);
      setBannerIndex(next);
    }, 2000);
    return () => clearInterval(timer);
  }, [bannerIndex, home.sliders?.length]);

  /**
   * update status wishlist
   * @param {*} item
   */
  const onUpdate = item => {
    dispatch(wishListActions.onUpdate(item));
  };

  /**
   * render banner
   */
  const renderBanner = () => {
    if (home.sliders?.length > 0) {
      return (
        <View style={{flex: 1}}>
          <PagerView
            ref={bannerPagerRef}
            style={{flex: 1}}
            initialPage={0}
            onPageSelected={e => setBannerIndex(e.nativeEvent.position)}>
            {home.sliders.map((item, index) => (
              <View key={item}>
                <Image source={{uri: item}} style={{flex: 1}} />
              </View>
            ))}
          </PagerView>
          {home.sliders.length > 1 && (
            <PaginationDots
              style={styles.contentPage}
              count={home.sliders.length}
              activeIndex={bannerIndex}
              dotStyle={{backgroundColor: colors.text}}
              activeDotColor={colors.primary}
            />
          )}
        </View>
      );
    }

    return (
      <Placeholder Animation={Loader}>
        <PlaceholderLine style={{height: '98%'}} />
      </Placeholder>
    );
  };

  /**
   * render Category list
   *
   * @returns
   */
  const renderCategory = () => {
    // 8 slots: the Agenda tile + up to 7 categories (6 + "more" if needed).
    let categories = home.categories;
    let enableMore = categories?.length > 7;
    if (enableMore) {
      categories = home.categories.slice(0, 6);
    }

    if (categories?.length > 0) {
      return (
        <View style={styles.serviceContent}>
          <TouchableOpacity
            style={[
              styles.serviceItem,
              {width: (Utils.getWidthDevice() - 40) * 0.25},
            ]}
            onPress={() => navigation.navigate('EventList')}>
            <View
              style={[
                styles.serviceCircleIcon,
                {backgroundColor: colors.primary},
              ]}>
              <Icon
                name="calendar-alt"
                size={20}
                color={BaseColor.whiteColor}
                solid
              />
            </View>
            <Text footnote numberOfLines={1}>
              {t('agenda')}
            </Text>
          </TouchableOpacity>
          {categories.map((item, index) => {
            return (
              <TouchableOpacity
                key={`category${item.id}`}
                style={[
                  styles.serviceItem,
                  {width: (Utils.getWidthDevice() - 40) * 0.25},
                ]}
                onPress={() => {
                  const filter = new FilterModel();
                  filter.category = [item];
                  filter.perPage = setting.perPage;
                  navigation.navigate('List', {filter});
                }}>
                <View
                  style={[
                    styles.serviceCircleIcon,
                    {backgroundColor: item.color},
                  ]}>
                  <Icon
                    name={Utils.iconConvert(item.icon)}
                    size={20}
                    color={BaseColor.whiteColor}
                    solid
                  />
                </View>
                <Text footnote numberOfLines={1}>
                  {t(item.title)}
                </Text>
              </TouchableOpacity>
            );
          })}
          {enableMore && (
            <TouchableOpacity
              style={[
                styles.serviceItem,
                {width: (Utils.getWidthDevice() - 40) * 0.25},
              ]}
              onPress={() => navigation.navigate('Category')}>
              <View
                style={[
                  styles.serviceCircleIcon,
                  {backgroundColor: BaseColor.kashmir},
                ]}>
                <Icon
                  name="ellipsis-h"
                  size={20}
                  color={BaseColor.whiteColor}
                  solid
                />
              </View>
              <Text footnote numberOfLines={1}>
                {t('more')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    return (
      <View style={styles.serviceContent}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((item, index) => {
          return (
            <View
              style={{
                width: (Utils.getWidthDevice() - 40) * 0.25,
                marginBottom: 8,
              }}
              key={`category${item}`}>
              <Placeholder Animation={Progressive}>
                <View style={{alignItems: 'center'}}>
                  <PlaceholderMedia style={styles.serviceCircleIcon} />
                  <PlaceholderLine
                    style={{width: '50%', height: 8, marginTop: 2}}
                  />
                </View>
              </Placeholder>
            </View>
          );
        })}
      </View>
    );
  };

  /**
   * render Popular list
   * @returns
   */
  const renderPopular = () => {
    if (home.popular?.length > 0) {
      return (
        <FlatList
          contentContainerStyle={{paddingLeft: 5, paddingRight: 20}}
          horizontal={true}
          showsHorizontalScrollIndicator={false}
          data={home.popular ?? []}
          keyExtractor={(item, index) => item.id.toString()}
          renderItem={({item, index}) => (
            <ListItem
              grid
              image={item.image?.full}
              title={item.title}
              subtitle={item.category?.title}
              phone={item.phone}
              rate={item.rate}
              status={item.status}
              rateStatus={item.rateStatus}
              numReviews={item.numReviews}
              favorite={item.favorite}
              showFavorite={false}
              onPress={() => {
                navigation.navigate('ProductDetail', {
                  id: item.id,
                });
              }}
              style={{
                marginLeft: 15, marginBottom: 1,
                width: Dimensions.get('window').width / 2.5,
              }}
            />
          )}
        />
      );
    }

    return (
      <FlatList
        contentContainerStyle={{paddingLeft: 5, paddingRight: 15}}
        horizontal={true}
        showsHorizontalScrollIndicator={false}
        data={[1, 2, 3, 4, 5]}
        keyExtractor={(item, index) => item.toString()}
        renderItem={({item, index}) => {
          return (
            <View style={[styles.popularItem, {marginLeft: 15}]}>
              <Placeholder Animation={Progressive}>
                <PlaceholderMedia
                  style={{width: '100%', height: '100%', borderRadius: 8}}
                />
              </Placeholder>
            </View>
          );
        }}
      />
    );
  };

  /**
   * Agenda: upcoming events, horizontally. Hidden when there are none.
   */
  const renderAgenda = () => {
    if (events?.length === 0) {
      return null;
    }
    return (
      <View>
        <View style={[styles.contentPopular, styles.sectionHeader]}>
          <Text title3 semibold>
            {t('agenda')}
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate('EventList')}>
            <Text body2 style={{color: colors.primary}}>
              {t('see_all')}
            </Text>
          </TouchableOpacity>
        </View>
        <FlatList
          contentContainerStyle={{paddingLeft: 5, paddingRight: 20}}
          horizontal={true}
          showsHorizontalScrollIndicator={false}
          data={events ?? [1, 2, 3]}
          keyExtractor={(item, index) => (events ? item.id : `event${index}`)}
          renderItem={({item}) => (
            <EventCard
              grid
              loading={!events}
              event={item}
              style={{
                marginLeft: 15,
                width: Dimensions.get('window').width / 2.2,
              }}
              onPress={() => navigation.navigate('EventDetail', {id: item.id})}
            />
          )}
        />
      </View>
    );
  };

  /**
   * render List recent
   * @returns
   */
  const renderRecent = () => {
    if (home.recents?.length > 0) {
      return home.recents.map((item, index) => {
        return (
          <ListItem
            small
            key={`recent${item.id}`}
            image={item.image?.full}
            title={item.title}
            subtitle={item.category?.title}
            rate={item.rate}
            style={{marginBottom: 15}}
            onPress={() => {
              navigation.navigate('ProductDetail', {
                id: item.id,
                onLike: favorite => {
                  item.favorite = favorite;
                  onUpdate(item);
                },
              });
            }}
          />
        );
      });
    }

    return [1, 2, 3].map((item, index) => {
      return (
        <ListItem
          small
          loading={true}
          key={`recent${item}`}
          style={{marginBottom: 15}}
        />
      );
    });
  };

  /**
   * The "+" button is always visible: signed-out users are invited to sign in
   * (or sign up from the sign-in screen) and land on AddPlace right after.
   */
  const onAddPlace = () => {
    trackAddPlaceClick(!!user);
    if (user) {
      navigation.navigate('AddPlace');
      return;
    }
    trackAddPlaceLoginPrompt('shown');
    Alert.alert({
      title: t('add_place'),
      message: t('add_place_login_required'),
      action: [
        {text: t('later'), onPress: () => trackAddPlaceLoginPrompt('later')},
        {
          text: t('sign_in'),
          onPress: () => {
            trackAddPlaceLoginPrompt('sign_in');
            // The Alert screen pops itself right after this callback: wait
            // for that, or it would pop the SignIn screen instead.
            setTimeout(
              () =>
                navigation.navigate('SignIn', {
                  source: 'add_place',
                  success: () => navigation.navigate('AddPlace'),
                }),
              350,
            );
          },
        },
      ],
    });
  };

  return (
    <View style={{flex: 1}}>
      <Animated.View
        style={[
          styles.imageBackground,
          {
            height: deltaY.interpolate({
              inputRange: [0, collapseDistance, collapseDistance],
              outputRange: [heightImageBanner, heightHeader, 0],
            }),
          },
        ]}>
        {renderBanner()}
      </Animated.View>
      <SafeAreaView
        style={BaseStyle.safeAreaView}
        edges={['right', 'top', 'left']}>
        <ScrollView
          onScroll={Animated.event(
            [
              {
                nativeEvent: {
                  contentOffset: {y: deltaY},
                },
              },
            ],
            {useNativeDriver: false},
          )}
          onContentSizeChange={() => {
            setHeightHeader(Utils.heightHeader());
          }}
          scrollEventThrottle={8}
          // Keep the last item reachable above the floating "+" button.
          contentContainerStyle={{paddingBottom: 80}}>
          <View
            style={[
              styles.searchForm,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                shadowColor: colors.border,
              },
              {marginTop: marginTopBanner},
            ]}>
            <TouchableOpacity
              onPress={() => navigation.navigate('SearchHistory')}>
              <View
                style={[BaseStyle.textInput, {backgroundColor: colors.card}]}>
                <Text body1 grayColor style={{flex: 1}}>
                  {t('search_location')}
                </Text>
                <View style={{paddingVertical: 8}}>
                  <View
                    style={[styles.lineForm, {backgroundColor: colors.border}]}
                  />
                </View>
                <Icon
                  name="location-arrow"
                  size={18}
                  color={colors.primaryLight}
                  solid
                />
              </View>
            </TouchableOpacity>
          </View>
          {renderCategory()}
          {renderAgenda()}
          <View style={styles.contentPopular}>
            <Text title3 semibold>
              {t('popular_location')}
            </Text>
          </View>
          {renderPopular()}
          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 15,
            }}>
            <Text title3 semibold>
              {t('recent_location')}
            </Text>
            <Text body2 grayColor style={{marginBottom: 15}}>
              {t('recent_location_subtitle')}
            </Text>
            {renderRecent()}
          </View>
        </ScrollView>
      </SafeAreaView>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('add_place')}
        activeOpacity={0.8}
        onPress={onAddPlace}
        style={[styles.fab, {backgroundColor: colors.primary}]}>
        <Icon name="plus" size={22} color={BaseColor.whiteColor} />
      </TouchableOpacity>
    </View>
  );
}
