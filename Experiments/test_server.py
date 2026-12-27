import unittest
from serve import config_for

class ServiceConfig(unittest.TestCase):
    def test_numeric(self):
        self.assertEqual(config_for({'seed':7, 'count':30, 'diameter':6.2}).count,30)
    def test_rejects_bad_request(self):
        for data in [{'count':0},{'count':True},{'seed':0.8},{'hz':8000},{'gravity':float('nan')},
                     {'angle':35,'length':64},{'count':400,'diameter':8},{'guard':18},[]]:
            with self.assertRaises(ValueError):
                config_for(data)
