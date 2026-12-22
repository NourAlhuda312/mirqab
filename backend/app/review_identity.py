"""Server-authenticated local reviewer identity; never accepted from a report body."""
from contextvars import ContextVar
import os
import secrets
from backend.app.errors import ServiceFailure

reviewer_identity=ContextVar('mirqab_reviewer',default=None)
REVIEW_OPERATIONS={'list_report_reviews','get_report_review','decide_report_review'}

def authenticate(header):
    token=os.getenv('MIRQAB_REVIEW_TOKEN','')
    name=os.getenv('MIRQAB_REVIEWER_NAME','').strip()
    if len(token)<32 or not name:
        raise ServiceFailure('DATA_NOT_READY')
    if not header.startswith('Bearer ') or not secrets.compare_digest(header[7:].encode(),token.encode()):
        raise ServiceFailure('AUTH_REQUIRED')
    return name
