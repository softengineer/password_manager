// Short, common, easy-to-type English words for memorable passphrases.
// Each word adds log2(WORDS.length) bits of entropy (~9 bits for ~500 words).
const RAW = `
able acid aged also area army away baby back bake ball band bank barn base bath bean bear beat bell belt bench
best bike bird blue boat body bold bolt bone book boot boss bowl brave bread brick bridge bright brush buck bulb
bunny burst bush busy cable cake calm camel camp candy cane cape card cargo carpet carrot case cash castle cat cave
cedar chair chalk charm chase cheek cheese cherry chess chief chip city clam clay clean cliff climb clock cloud
clover coach coast coat cobra cocoa code coin comet cook coral corn couch cozy crab craft crane crisp crow crown
cube cupid curve daisy dance dash dawn deer delta denim desk dial diary dice dime dingo dish diver dock dog dolphin
donut door dove dragon drama dream drift drum duck dune eagle early earth easel echo edge eel elbow elder elk ember
emu epic equal fable face fair falcon fancy farm fawn feast fern ferry fever field fig film finch fire fish flag
flame flash fleet flint float flock flute foam focus fog folk forest fork fort fossil fox frame frog frost fruit
fudge fury gala galaxy game garden gate gecko gem genie ghost giant ginger glade glass globe glow goat gold golf
goose grain grape grass gravy green grid grill grove guide guitar gull habit hail hammer happy harbor harp hawk
hazel heart heron hike hill hippo honey hood hook hope horn horse hotel house humor husky igloo inch index ink
iris iron island ivory ivy jacket jade jaguar jam jazz jelly jet jewel jog joke jolly judge juice jumbo jungle
kayak kettle key kid kite kiwi knee knot koala ladder lake lamb lamp lance laser lava lawn leaf lemon lens level
lilac lily lime linen lion lizard llama lobster lodge logic lotus lucky lunar lunch lynx magic magnet mango maple
marble march mask meadow medal melon mercy metal meteor mild mint mirror mist mocha model mole monkey moon moose
moss motor mouse mud mule music nest night ninja noble north nova nut oak oasis ocean olive omega onion opal open
orbit orchid otter oven owl ox oyster paddle palm panda paper park parrot pasta peach pearl pebble pecan pepper
piano pickle pilot pine pink pixel pizza plain planet plum polar pond pony poppy prism pulse puma pumpkin puppy
quail quartz queen quest quick quiet quill rabbit radar radio rain ranch raven razor reef relay rhino ribbon rice
ridge ring river robin robot rocket rose ruby rug salad salmon sand satin scarf scout sea seal shark sheep shell
shore silk silver siren sketch sky sled slope smile snail snake snow soap sofa solar sonic spark sphinx spice
spider spoon spring squid star steam stone storm stove straw stream sugar summit sun swan sweet swift table taco
tango tea tiger timber toast token topaz torch tower trail train tree tribe trout tulip tuna tundra turtle twig
umbra union unity urban valley vapor velvet venus vine violet viper visor vivid volt waffle wagon walnut walrus
wave wheat whale whisk willow wind wing winter wizard wolf wood wool yacht yak yarn yeti yoga yolk zebra zen zero
zesty zinc zone
`;

export const WORDS = [...new Set(RAW.split(/\s+/).filter(Boolean))];
