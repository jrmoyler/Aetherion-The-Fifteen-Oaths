"""Where each finished hero wears something other than cloth, leather, skin and hair. Read off the bodies by eye.

A zone is (what, x0, x1, y0, y1[, side]) in metres on the resting body: x to the hero's left, y up; side 'f' or 'b' keeps to the
front or back half. ('|what' ...) mirrors: x is then a distance from the middle. Inside a zone only paint of the right colour counts:
  steel  grey metal     light  its palest parts     gold  gold and brass     copper     plate  dark grey metal
  beard  pale hair
  enamel pale, hard, glossy   gloss  lacquer, horn, visor   glass  glass, gems, liquids
GILT heroes have gold thread and fittings all over. PLAIN says how far brown paint is to be taken for smooth leather (1 fully).
"""
GILT = {'oath-03-sorcerer', 'oath-04-ninja', 'oath-04-sorcerer', 'oath-08-ninja', 'oath-08-sorcerer', 'oath-09-ninja', 'oath-09-sorcerer',
        'oath-10-sorcerer', 'oath-12-sorcerer', 'oath-14-ninja', 'oath-14-sorcerer', 'oath-15-sorcerer'}
PLAIN = {'oath-05-ninja': .55, 'oath-05-sorcerer': .55, 'oath-06-sorcerer': .3, 'oath-07-ninja': .3, 'oath-07-sorcerer': .15}
ZONES = {
    'oath-01-ninja': [('light', .04, .17, 1.40, 1.55), ('steel', -.05, .04, 1.07, 1.14), ('plate', -.08, .08, 1.55, 1.68, 'f'), ('lacquer', -.17, .16, 1.15, 1.40), ('|lacquer', .38, .62, 1.02, 1.30)],
    'oath-01-sorcerer': [('plate', .05, .25, 1.30, 1.65), ('lacquer', .05, .25, 1.30, 1.65), ('|steel', .06, .17, 1.14, 1.26), ('plate', -.26, .02, .94, 1.27, 'b')],
    'oath-02-ninja': [('|ice', .33, .62, 1.00, 1.22)],
    'oath-02-sorcerer': [('beard', -.13, .13, 1.36, 1.80, 'f'), ('steel', -.34, -.10, .86, 1.27), ('|plate', .43, .70, 1.18, 1.46), ('|ice', .05, .18, 1.70, 1.92)],
    'oath-03-ninja': [('gold', -.62, -.40, 1.12, 1.45), ('steel', -.05, .05, 1.14, 1.22)],
    'oath-03-sorcerer': [('copper', -.26, .26, 1.24, 1.47), ('|copper', .10, .36, 1.28, 1.56), ('|glass', .14, .46, 1.42, 1.65), ('|enamel', .0, .26, .03, .38), ('|copper', .0, .27, .02, .38), ('|copper', .38, .62, .88, 1.08), ('|copper', .0, .5, .98, 1.24)],
    'oath-04-ninja': [('enamel', -.18, .18, 1.42, 1.78), ('gloss', -.12, .10, 1.44, 1.60, 'f'), ('enamel', -.43, -.05, 1.15, 1.43), ('|enamel', .10, .26, .14, .38), ('|enamel', .38, .62, .95, 1.18), ('gem', -.17, .04, .90, 1.20, 'b'), ('|gold', .0, .2, .0, .16)],
    'oath-04-sorcerer': [('enamel', -.27, .27, 1.33, 1.56), ('gem', -.29, .29, .84, 1.08, 'f'), ('|gold', .0, .2, .0, .26), ('|enamel', .45, .65, 1.03, 1.20)],
    'oath-05-ninja': [('plate', -.09, .09, 1.57, 1.72, 'f'), ('gem', .12, .30, .86, 1.16)],
    'oath-05-sorcerer': [('|plate', .14, .27, 1.38, 1.78), ('steel', -.05, .05, 1.06, 1.15), ('gem', .22, .45, 1.45, 1.75)],
    'oath-06-ninja': [('enamel', -.18, .10, 1.45, 1.72, 'f')],
    'oath-06-sorcerer': [('|gloss', .09, .28, 1.52, 2.05)],
    'oath-08-ninja': [('plate', -.17, .17, 1.50, 1.68, 'f'), ('|gold', .38, .66, 1.00, 1.25), ('vial', -.6, .6, .9, 1.65)],
    'oath-08-sorcerer': [('vial', -.6, .6, .85, 1.55), ('|glass', .05, .30, 1.42, 1.52), ('|gold', .32, .62, .95, 1.20), ('|gold', .03, .20, .0, .12, 'f'), ('gold', .03, .24, 1.42, 1.80), ('gold', -.12, .22, 1.02, 1.45, 'b')],
    'oath-09-ninja': [('enamel', .10, .33, 1.28, 1.56), ('|enamel', .27, .75, .95, 1.36), ('|enamel', .0, .25, .0, .24), ('enamel', -.1, .1, 1.50, 1.67, 'f')],
    'oath-09-sorcerer': [('gold', -.18, .18, .96, 1.21)],
    'oath-10-ninja': [('plate', -.16, .16, 1.78, 2.04), ('gloss', -.16, .16, 1.76, 2.04), ('plate', -.56, -.17, 1.38, 1.92), ('light', -.26, .31, 1.34, 1.72, 'f'), ('plate', .18, .46, 1.50, 1.77), ('|plate', .42, .95, 1.05, 1.50), ('|plate', .13, .32, .0, .66), ('|plate', .0, .32, .0, .40), ('steel', -.05, .05, 1.17, 1.27)],
    'oath-10-sorcerer': [('steel', -.21, .21, 1.31, 1.43), ('steel', .10, .26, 1.35, 1.66), ('steel', -.10, .10, .92, 1.13), ('gem', -.06, .06, .97, 1.09), ('|steel', .15, .42, .42, .97), ('|steel', .08, .52, .20, .44)],
    'oath-11-ninja': [('steel', .13, .23, .52, .82), ('light', -.03, .14, 1.04, 1.17, 'f')],
    'oath-11-sorcerer': [('light', -.05, .05, 1.17, 1.56, 'f')],
    'oath-12-ninja': [('|steel', .06, .33, .86, 1.23)],
    'oath-12-sorcerer': [('gold', -.26, .26, 1.24, 1.53), ('|gold', .20, .44, 1.13, 1.60), ('|steel', .20, .44, 1.13, 1.60), ('|redglass', .20, .44, 1.13, 1.60), ('gold', -.07, .22, .86, 1.17, 'f')],
    'oath-13-ninja': [('enamel', -.07, .07, 1.53, 1.80, 'f'), ('light', -.35, .35, .10, 1.52), ('|steel', .37, .75, .93, 1.28), ('|steel', .0, .22, .0, .06)],
    'oath-13-sorcerer': [('light', .05, .26, .87, 1.16), ('light', -.04, .09, 1.02, 1.16, 'f'), ('|light', .33, .66, .98, 1.25), ('|steel', .0, .22, .0, .05)],
    'oath-14-ninja': [('gold', .04, .31, .82, 1.19), ('gold', -.11, .11, 1.65, 1.79, 'f'), ('|gold', .42, .70, 1.00, 1.30), ('|gold', .0, .26, .0, .27)],
    'oath-14-sorcerer': [('|gold', .30, .68, .84, 1.24), ('|plate', .34, .68, .84, 1.20), ('gold', -.33, -.10, .55, 1.50, 'b'), ('steel', -.31, -.09, .57, .80, 'b'), ('gold', -.13, .10, 1.00, 1.46, 'b'), ('gold', -.09, .09, .98, 1.12)],
    'oath-15-ninja': [('gloss', -.13, .13, 1.48, 1.70, 'f'), ('|steel', .10, .34, .16, .62), ('|plate', .35, .72, .92, 1.28), ('|light', .04, .33, .80, 1.13), ('light', -.17, .17, 1.13, 1.50), ('|lacquer', .0, .72, .0, 1.5)],
    'oath-15-sorcerer': [('plate', -.09, .09, 1.26, 1.60, 'b'), ('|plate', .10, .27, 1.26, 1.80, 'b'), ('|steel', .40, .90, .92, 1.42), ('|gold', .40, .90, .92, 1.42), ('light', -.05, .06, 1.15, 1.60, 'f'), ('|lacquer', .40, .90, .92, 1.42)],
}
