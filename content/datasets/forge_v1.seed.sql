INSERT INTO smiths VALUES
(1, 'Brannoc Ironhand', 'weapons', DATE '2031-04-02', true),
(2, 'Hilde Emberforge', 'armor', DATE '2035-09-17', true),
(3, 'Tamsin Coldsteel', 'weapons', DATE '2039-01-10', true),
(4, 'Old Garrick', 'repairs', DATE '2019-06-30', false),
(5, 'Wren Silverthread', 'trinkets', DATE '2041-11-05', true),
(6, 'Ossian Blackanvil', 'armor', DATE '2028-03-22', false);

INSERT INTO price_list VALUES
('Iron Shortsword', 45.00, 'iron'),
('Steel Longsword', 120.00, 'steel'),
('Steel Warhammer', 140.00, 'steel'),
('Iron Helm', 35.00, 'iron'),
('Steel Breastplate', 260.00, 'steel'),
('Chainmail Hauberk', 220.00, 'steel'),
('Silver Dagger', 95.00, 'silver'),
('Silver Ring', 60.00, 'silver'),
('Mithril Circlet', 480.00, 'mithril'),
('Iron Shield', 55.00, 'iron');

INSERT INTO forge_orders VALUES
(1, 'Aldric Vane', 'Steel Longsword', 1, 120.00, 'collected', DATE '2042-04-02', 1),
(2, 'Elowen Ashgrove', 'Silver Dagger', 2, 95.00, 'collected', DATE '2042-04-05', 3),
(3, 'Durgan Coalbeard', 'Steel Warhammer', 1, 140.00, 'ready', DATE '2042-04-19', 1),
(4, 'Durgan Coalbeard', 'Iron Shield', 3, 55.00, 'forging', DATE '2042-05-02', 2),
(5, 'Grisha Bonecleaver', 'Iron Shortsword', 4, 45.00, 'cancelled', DATE '2042-05-03', 3),
(6, 'Lyra Moonwhisper', 'Silver Ring', 1, 60.00, 'collected', DATE '2042-05-06', 5),
(7, 'Kaelen Stormrider', 'Steel Breastplate', 1, 260.00, 'forging', DATE '2042-05-11', 2),
(8, 'Selka Nightbloom', 'Silver Dagger', 1, 95.00, 'queued', DATE '2042-05-20', NULL),
(9, 'Aldric Vane', 'Iron Helm', 1, 35.00, 'ready', DATE '2042-05-22', 2),
(10, 'Hakon Ironside', 'Chainmail Hauberk', 1, 220.00, 'queued', DATE '2042-05-27', NULL),
(11, 'Zara Sandveil', 'Mithril Circlet', 1, 480.00, 'forging', DATE '2042-05-29', 5),
(12, 'Ruk Gorehand', 'Steel Warhammer', 2, 140.00, 'cancelled', DATE '2042-06-01', 1),
(13, 'Ingrid Frostmane', 'Iron Shortsword', 2, 45.00, 'queued', DATE '2042-06-03', NULL),
(14, 'Ingrid Frostmane', 'Iron Shortsword', 2, 45.00, 'queued', DATE '2042-06-03', NULL),
(15, 'Corwin Blackbriar', 'Silver Ring', 3, 60.00, 'ready', DATE '2042-06-05', 5),
(16, 'Nyx Shadowmere', 'Shadowglass Blade', 1, 310.00, 'queued', DATE '2042-06-07', NULL),
(17, 'Dagna Stonehelm', 'Iron Helm', 2, 35.00, 'forging', DATE '2042-06-09', 2),
(18, 'Dagna Stonehelm', 'Iron Helm', 2, 35.00, 'forging', DATE '2042-06-09', 2),
(19, 'Rowan Alderwyn', 'Steel Longsword', 1, 120.00, 'queued', DATE '2042-06-12', NULL),
(20, 'Mirelle Dawnsong', 'Silver Dagger', 1, 95.00, 'queued', DATE '2042-06-14', NULL);

INSERT INTO new_prices VALUES
('Iron Shortsword', 48.00),
('Silver Dagger', 99.00),
('Mithril Circlet', 520.00),
('Iron Shield', 52.50);
