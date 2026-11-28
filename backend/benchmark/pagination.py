from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """Listeler sayfa sayfa döner: {count, next, previous, results}.

    ?page=2           hangi sayfa (varsayılan 1)
    ?page_size=50     sayfa başına kayıt (varsayılan 20, en fazla 100)
    """

    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100
