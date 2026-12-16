import json
import pytest
from scripts.run_project import configure_reviewer_environment

def test_blank_env_template_does_not_disable_private_reviewer(monkeypatch,tmp_path):
 monkeypatch.setenv('MIRQAB_REVIEW_TOKEN','');monkeypatch.setenv('MIRQAB_REVIEWER_NAME','')
 (tmp_path/'reviewer.private.json').write_text(json.dumps({'token':'TEST_ONLY_TOKEN_000000000000000000000','reviewer_name':'TEST_REVIEWER'}))
 configure_reviewer_environment(tmp_path)
 import os
 assert os.environ['MIRQAB_REVIEWER_NAME']=='TEST_REVIEWER'
 assert os.environ['MIRQAB_REVIEW_TOKEN']=='TEST_ONLY_TOKEN_000000000000000000000'

def test_partial_explicit_reviewer_identity_is_rejected(monkeypatch,tmp_path):
 monkeypatch.setenv('MIRQAB_REVIEW_TOKEN','TEST_ONLY_TOKEN_000000000000000000000');monkeypatch.setenv('MIRQAB_REVIEWER_NAME','')
 with pytest.raises(ValueError):configure_reviewer_environment(tmp_path)
